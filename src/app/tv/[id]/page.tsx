import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EpisodeTracker, NotifyToggle, SeriesProgress, type SeasonData } from "@/components/EpisodeTracker";
import { KeyMissing } from "@/components/KeyMissing";
import { MediaCollection } from "@/components/MediaCollection";
import { PeopleRow } from "@/components/PeopleRow";
import { ActionBar, ListsCard, RatingCard } from "@/components/TitleActions";
import { TitleHero } from "@/components/TitleHero";
import { WatchCard } from "@/components/WatchCard";
import { toCards } from "@/lib/cards";
import { formatDate, yearOf } from "@/lib/media";
import type { Meta } from "@/lib/store";
import { getSeason, getTv, hasTmdbKey, WATCH_REGION, type TvDetails } from "@/lib/tmdb";
import { pickTrailer } from "@/lib/trailer";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const t = hasTmdbKey() ? await getTv(Number(id)) : null;
  return { title: t ? `${t.name} (сериал)` : "Сериал" };
}

export default function TvPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="h-[520px] animate-pulse bg-surface" />}>
      <Tv params={params} />
    </Suspense>
  );
}

const STATUS: Record<string, string> = {
  "Returning Series": "Продлён",
  Ended: "Завершён",
  Canceled: "Закрыт",
  "In Production": "В производстве",
  Planned: "Анонсирован",
  Pilot: "Пилот",
};

async function Tv({ params }: { params: Params }) {
  if (!hasTmdbKey()) return <KeyMissing />;
  const { id } = await params;
  const t = await getTv(Number(id));
  if (!t) notFound();
  await connection(); // дата «сегодня» должна считаться при каждом запросе
  const today = new Date().toISOString().slice(0, 10);

  const regular = t.seasons.filter((s) => s.season_number > 0);
  const seasonData = await Promise.all(regular.map((s) => getSeason(t.id, s.season_number)));
  const seasons: SeasonData[] = seasonData
    .map((s, i) => ({
      n: regular[i].season_number,
      name: s?.name ?? regular[i].name,
      episodes: (s?.episodes ?? []).map((e) => ({ n: e.episode_number, name: e.name, airDate: e.air_date, runtime: e.runtime })),
    }))
    .filter((s) => s.episodes.length);
  const totalAired = seasons.reduce((a, s) => a + s.episodes.filter((e) => e.airDate && e.airDate <= today).length, 0);

  const year = yearOf(t.first_air_date);
  const lastYear = yearOf(t.last_air_date);
  const genres = t.genres.map((g) => g.name.charAt(0).toUpperCase() + g.name.slice(1));
  const cast = (t.credits?.cast ?? []).slice(0, 14);
  const similarSource = (t.recommendations?.results.length ? t.recommendations.results : t.similar?.results) ?? [];
  const similar = (await toCards(similarSource, "tv")).filter((c) => !c.year || c.year >= 2000).slice(0, 12);
  const runtime = t.episode_run_time[0];
  const meta: Meta = { kind: "tv", id: t.id, title: t.name, poster: t.poster_path, year, genres, runtime };

  return (
    <main>
      <TitleHero
        backdrop={t.backdrop_path}
        poster={t.poster_path}
        title={t.name}
        genres={genres.slice(0, 3)}
        badge={<StatusBadge t={t} />}
        meta={[
          t.original_name !== t.name ? t.original_name : null,
          `сериал · ${year ?? ""}${t.in_production ? " — …" : lastYear && lastYear !== year ? ` — ${lastYear}` : ""}`,
          `${t.number_of_seasons} сез.`,
          t.networks[0]?.name,
        ]
          .filter(Boolean)
          .join(" · ")}
        sub={
          t.created_by.length > 0 && (
            <>
              Создатель{" "}
              {t.created_by.map((c, i) => (
                <span key={c.id}>
                  {i > 0 && ", "}
                  <Link href={`/person/${c.id}`} className="font-bold text-ink hover:text-accent">
                    {c.name}
                  </Link>
                </span>
              ))}
            </>
          )
        }
        scores={t.vote_count > 20 ? [{ label: "TMDB", value: t.vote_average.toFixed(1) }] : []}
      >
        <div className="mt-3">
          <SeriesProgress meta={meta} totalAired={totalAired} />
        </div>
        <ActionBar meta={meta} />
      </TitleHero>

      <div className="mx-auto flex max-w-[1440px] flex-wrap gap-8 px-4 py-8 md:gap-12 md:px-14 md:py-10">
        <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-10">
          <EpisodeTracker meta={meta} seasons={seasons} today={today} />
          {t.overview && (
            <section>
              <h2 className="mb-3 text-xl font-extrabold md:text-2xl">О сериале</h2>
              <p className="max-w-3xl leading-relaxed text-soft">{t.overview}</p>
            </section>
          )}
          {cast.length > 0 && (
            <section>
              <h2 className="mb-4 text-xl font-extrabold md:text-2xl">В ролях</h2>
              <PeopleRow people={cast.map((c) => ({ id: c.id, name: c.name, profile_path: c.profile_path, sub: c.character }))} />
            </section>
          )}
        </div>
        <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
          <NotifyToggle meta={meta} hint={nextHint(t)} />
          <RatingCard meta={meta} />
          <WatchCard
            title={t.name}
            originalTitle={t.original_name !== t.name ? t.original_name : undefined}
            year={year}
            providers={t["watch/providers"]?.results?.[WATCH_REGION]}
            trailerKey={pickTrailer(t.videos?.results)}
          />
          <ListsCard meta={meta} />
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pb-14 md:px-14">
          <h2 className="mb-4 text-xl font-extrabold md:text-2xl">Похожие сериалы</h2>
          <MediaCollection cards={similar} toolbar={false} />
        </section>
      )}
    </main>
  );
}

function StatusBadge({ t }: { t: TvDetails }) {
  const label = STATUS[t.status] ?? t.status;
  const live = t.in_production || t.status === "Returning Series";
  return (
    <div className={`mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-extrabold ${live ? "bg-[#163a2a] text-good" : "bg-surface text-soft"}`}>
      <span className={`size-2 rounded-full ${live ? "bg-good" : "bg-muted"}`} />
      {label}
      {t.next_episode_to_air && ` · следующая серия ${formatDate(t.next_episode_to_air.air_date)}`}
    </div>
  );
}

function nextHint(t: TvDetails) {
  if (t.next_episode_to_air) return `Ближайшая серия: S${t.next_episode_to_air.season_number} · E${t.next_episode_to_air.episode_number}, ${formatDate(t.next_episode_to_air.air_date)}`;
  if (t.status === "Returning Series") return "Сериал продлён, дата нового сезона пока не объявлена";
  if (t.status === "Ended" || t.status === "Canceled") return "Сериал завершён — но если его воскресят, я сообщу";
  return "Сообщу, как только появится дата";
}
