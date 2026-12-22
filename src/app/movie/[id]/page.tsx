import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { KeyMissing } from "@/components/KeyMissing";
import { MediaCollection } from "@/components/MediaCollection";
import { PeopleRow } from "@/components/PeopleRow";
import { ActionBar, HistoryCard, ListsCard, RatingCard } from "@/components/TitleActions";
import { TitleHero } from "@/components/TitleHero";
import { WatchCard } from "@/components/WatchCard";
import { toCards } from "@/lib/cards";
import { formatRuntime, yearOf } from "@/lib/media";
import type { Meta } from "@/lib/store";
import { getMovie, hasTmdbKey, WATCH_REGION } from "@/lib/tmdb";
import { pickTrailer } from "@/lib/trailer";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const m = hasTmdbKey() ? await getMovie(Number(id)) : null;
  return { title: m ? `${m.title} (${yearOf(m.release_date) ?? ""})` : "Фильм" };
}

export default function MoviePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="h-[520px] animate-pulse bg-surface" />}>
      <Movie params={params} />
    </Suspense>
  );
}

async function Movie({ params }: { params: Params }) {
  if (!hasTmdbKey()) return <KeyMissing />;
  const { id } = await params;
  const m = await getMovie(Number(id));
  if (!m) notFound();

  const year = yearOf(m.release_date);
  const genres = m.genres.map((g) => g.name.charAt(0).toUpperCase() + g.name.slice(1));
  const directors = (m.credits?.crew ?? []).filter((c) => c.job === "Director");
  const cast = (m.credits?.cast ?? []).slice(0, 14);
  const similarSource = (m.recommendations?.results.length ? m.recommendations.results : m.similar?.results) ?? [];
  const similar = (await toCards(similarSource, "movie")).filter((c) => !c.year || c.year >= 2000).slice(0, 12);
  const meta: Meta = { kind: "movie", id: m.id, title: m.title, poster: m.poster_path, year, genres, runtime: m.runtime ?? undefined };

  return (
    <main>
      <TitleHero
        backdrop={m.backdrop_path}
        poster={m.poster_path}
        title={m.title}
        genres={genres.slice(0, 3)}
        meta={[m.original_title !== m.title ? m.original_title : null, year, m.production_countries?.map((c) => c.name).slice(0, 2).join(", "), formatRuntime(m.runtime)]
          .filter(Boolean)
          .join(" · ")}
        sub={
          directors.length > 0 && (
            <>
              Режиссёр{" "}
              {directors.map((d, i) => (
                <span key={d.id}>
                  {i > 0 && ", "}
                  <Link href={`/person/${d.id}`} className="font-bold text-ink hover:text-accent">
                    {d.name}
                  </Link>
                </span>
              ))}
            </>
          )
        }
        scores={m.vote_count > 20 ? [{ label: "TMDB", value: m.vote_average.toFixed(1) }] : []}
      >
        <ActionBar meta={meta} />
      </TitleHero>

      <div className="mx-auto flex max-w-[1440px] flex-wrap gap-8 px-4 py-8 md:gap-12 md:px-14 md:py-10">
        <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-10">
          <RatingCard meta={meta} />
          <HistoryCard meta={meta} />
          {m.overview && (
            <section>
              <h2 className="mb-3 text-xl font-extrabold md:text-2xl">О фильме</h2>
              {m.tagline && <p className="mb-2 font-bold italic text-soft">«{m.tagline}»</p>}
              <p className="max-w-3xl text-base leading-relaxed text-soft">{m.overview}</p>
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
          <WatchCard
            title={m.title}
            originalTitle={m.original_title !== m.title ? m.original_title : undefined}
            year={year}
            providers={m["watch/providers"]?.results?.[WATCH_REGION]}
            trailerKey={pickTrailer(m.videos?.results)}
          />
          <ListsCard meta={meta} />
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pb-14 md:px-14">
          <h2 className="mb-4 text-xl font-extrabold md:text-2xl">Похожие</h2>
          <MediaCollection cards={similar} toolbar={false} />
        </section>
      )}
    </main>
  );
}
