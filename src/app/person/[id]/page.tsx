import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { KeyMissing } from "@/components/KeyMissing";
import { MediaCollection } from "@/components/MediaCollection";
import { toCards } from "@/lib/cards";
import { formatDate, img } from "@/lib/media";
import { getPerson, hasTmdbKey, type ListItem } from "@/lib/tmdb";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const p = hasTmdbKey() ? await getPerson(Number(id)) : null;
  return { title: p?.name ?? "Актёр" };
}

export default function PersonPage({ params }: { params: Params }) {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-14 md:py-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface" />}>
        <Person params={params} />
      </Suspense>
    </main>
  );
}

const JOBS: Record<string, string> = { Director: "режиссёр", Screenplay: "сценарий", Writer: "сценарий", Producer: "продюсер", Creator: "создатель" };

async function Person({ params }: { params: Params }) {
  if (!hasTmdbKey()) return <KeyMissing />;
  const { id } = await params;
  const p = await getPerson(Number(id));
  if (!p) notFound();

  const byDate = (a: ListItem, b: ListItem) => (b.release_date || b.first_air_date || "0").localeCompare(a.release_date || a.first_air_date || "0");
  // Ток-шоу и камео в документалках только мешают — убираем роли «самого себя».
  const cast = (p.combined_credits?.cast ?? []).filter((c) => !/^(himself|herself|self|сам|сама)\b/i.test(c.character ?? "")).sort(byDate);
  const crew = (p.combined_credits?.crew ?? []).filter((c) => c.job && JOBS[c.job]).map((c) => ({ ...c, character: undefined, job: JOBS[c.job!] })).sort(byDate);

  const [castCards, crewCards] = await Promise.all([toCards(cast), toCards(crew)]);
  const photo = img(p.profile_path, "w500");
  const directorFirst = p.known_for_department === "Directing";

  const sections = [
    { title: "Фильмы и сериалы", cards: castCards },
    { title: "Как режиссёр и автор", cards: crewCards },
  ].filter((s) => s.cards.length);
  if (directorFirst) sections.reverse();

  return (
    <>
      <section className="flex flex-col gap-6 md:flex-row md:gap-10">
        <div className="relative aspect-[2/3] w-40 shrink-0 overflow-hidden rounded-2xl bg-surface2 md:w-60">
          {photo && <Image src={photo} alt={p.name} fill sizes="240px" className="object-cover" priority />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-extrabold uppercase tracking-[1.5px] text-accent">
            {p.known_for_department === "Acting" ? "Актёр" : p.known_for_department === "Directing" ? "Режиссёр" : p.known_for_department}
          </div>
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight md:text-6xl">{p.name}</h1>
          <div className="mt-3 text-soft">
            {[p.birthday && `родился ${formatDate(p.birthday)}`, p.deathday && `умер ${formatDate(p.deathday)}`, p.place_of_birth].filter(Boolean).join(" · ")}
          </div>
          <div className="mt-4 flex gap-6 text-sm">
            <span>
              <b className="text-xl">{castCards.length}</b> <span className="text-muted">ролей</span>
            </span>
            {crewCards.length > 0 && (
              <span>
                <b className="text-xl">{crewCards.length}</b> <span className="text-muted">как автор</span>
              </span>
            )}
          </div>
          {p.biography && (
            <details className="group mt-5 max-w-3xl">
              <summary className="cursor-pointer list-none text-[15px] leading-relaxed text-soft">
                <span className="line-clamp-4 group-open:line-clamp-none">{p.biography}</span>
                <span className="mt-1 inline-block text-sm font-bold text-accent group-open:hidden">Читать полностью</span>
              </summary>
            </details>
          )}
        </div>
      </section>

      {sections.map((s) => (
        <section key={s.title} className="mt-12">
          <h2 className="mb-4 text-2xl font-extrabold">{s.title}</h2>
          <MediaCollection cards={s.cards} yearToggle />
        </section>
      ))}
    </>
  );
}
