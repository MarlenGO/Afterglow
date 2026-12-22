import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { KeyMissing } from "@/components/KeyMissing";
import { MediaCollection } from "@/components/MediaCollection";
import { Filters } from "@/components/Filters";
import { PeopleRow } from "@/components/PeopleRow";
import { toCards } from "@/lib/cards";
import { discover, getGenres, hasTmdbKey, searchMulti, type ListItem, type Paged } from "@/lib/tmdb";

export const metadata: Metadata = { title: "Фильмы и сериалы" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default function SearchPage({ searchParams }: { searchParams: SP }) {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-14 md:py-9">
      <Suspense fallback={<SearchSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

async function Results({ searchParams }: { searchParams: SP }) {
  if (!hasTmdbKey()) return <KeyMissing />;
  const sp = await searchParams;
  const q = one(sp.q)?.trim() ?? "";
  const type = (one(sp.type) as "all" | "movie" | "tv") || "all";
  const fromRaw = one(sp.from);
  const from = fromRaw === undefined ? 2000 : Number(fromRaw) || 0;
  const genre = one(sp.genre);
  const rating = Number(one(sp.rating)) || undefined;
  const sort = one(sp.sort) || "popularity.desc";
  const toRaw = Number(one(sp.to)) || undefined;
  const to = toRaw && toRaw >= from ? toRaw : undefined;
  const perRaw = Number(one(sp.per));
  const per = PER_OPTIONS.includes(perRaw) ? perRaw : DEFAULT_PER;
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const [movieGenres, tvGenres] = await Promise.all([getGenres("movie"), getGenres("tv")]);
  const genres = type === "tv" ? tvGenres : type === "movie" ? movieGenres : mergeGenres(movieGenres, tvGenres);

  let items: ListItem[] = [];
  let people: ListItem[] = [];
  let totalPages = 1;

  if (q) {
    const res = await fetchRange((p) => searchMulti(q, p), page, per);
    totalPages = res.totalPages;
    for (const it of res.items) {
      if (it.media_type === "person") {
        if (!people.some((p) => p.id === it.id)) people.push(it);
      } else if (type === "all" || it.media_type === type) items.push(it);
    }
    people = people.filter((p) => p.profile_path || (p.known_for?.length ?? 0) > 0).slice(0, 12);
  } else {
    const types = type === "all" ? (["movie", "tv"] as const) : ([type] as const);
    // В режиме «Всё» делим страницу пополам между фильмами и сериалами.
    const perType = Math.ceil(per / types.length);
    const results = await Promise.all(
      types.map((t) => fetchRange((p) => discover({ type: t, from: from || undefined, to, genre, minRating: rating, sort, page: p }), page, perType)),
    );
    totalPages = Math.max(...results.map((r) => r.totalPages));
    items = results
      .flatMap((r, i) => r.items.map((it) => ({ ...it, media_type: types[i] })))
      .sort((a, b) => sortValue(b, sort) - sortValue(a, sort));
  }
  const seen = new Set<string>();
  items = items.filter((it) => {
    const k = `${it.media_type}:${it.id}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });

  const cards = await toCards(items);

  const pageHref = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && k !== "page") u.set(k, v);
    if (p > 1) u.set("page", String(p));
    return `/search?${u.toString()}`;
  };
  const perHref = (n: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && k !== "page" && k !== "per") u.set(k, v);
    if (n !== DEFAULT_PER) u.set("per", String(n));
    return `/search?${u.toString()}`;
  };

  return (
    <div className="flex flex-col gap-8 md:flex-row md:gap-10">
      <Filters genres={genres} q={q} type={type} from={from} to={to} genre={genre} rating={rating} sort={sort} per={per} perOptions={PER_OPTIONS} />
      <section className="min-w-0 flex-1">
        <h1 className="mb-5 text-2xl font-extrabold md:text-3xl">
          {q ? <>Поиск: «{q}»</> : "Каталог"}
        </h1>

        {people.length > 0 && (
          <div className="mb-8">
            <h2 className="mb-3 text-lg font-extrabold">Актёры и режиссёры</h2>
            <PeopleRow people={people.map((p) => ({ id: p.id, name: p.name ?? "", profile_path: p.profile_path ?? null, sub: knownFor(p) }))} />
          </div>
        )}

        <MediaCollection cards={cards} yearToggle={Boolean(q)} empty={q ? "По такому запросу фильмов не нашлось" : "Под эти фильтры ничего не подошло"} />

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm font-bold">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="rounded-xl border border-line2 px-4 py-2.5 hover:border-accent">
              ← Назад
            </Link>
          )}
          {totalPages > 1 && (
            <span className="text-muted">
              страница {page} из {totalPages}
            </span>
          )}
          {page < totalPages && (
            <Link href={pageHref(page + 1)} className="rounded-xl border border-line2 px-4 py-2.5 hover:border-accent">
              Дальше →
            </Link>
          )}
          <span className="flex items-center gap-1 rounded-xl bg-surface p-1">
            <span className="px-2 font-semibold text-muted">по</span>
            {PER_OPTIONS.map((n) => (
              <Link
                key={n}
                href={perHref(n)}
                className={`rounded-[9px] px-2.5 py-1.5 ${n === per ? "bg-line2 text-ink" : "text-muted hover:text-ink"}`}
              >
                {n}
              </Link>
            ))}
          </span>
        </div>
      </section>
    </div>
  );
}

const PER_OPTIONS = [40, 50, 100, 200, 300];
const DEFAULT_PER = 40;
const TMDB_PAGE = 20;
const TMDB_MAX_PAGE = 500; // дальше 500-й страницы TMDB не отдаёт

/** Достаёт «свою» страницу размером per, склеивая нужные страницы TMDB по 20 штук. */
async function fetchRange(load: (p: number) => Promise<Paged<ListItem> | null>, page: number, per: number) {
  const start = (page - 1) * per;
  const first = Math.floor(start / TMDB_PAGE) + 1;
  const last = Math.min(Math.floor((start + per - 1) / TMDB_PAGE) + 1, TMDB_MAX_PAGE);
  const pages = first > last ? [] : await Promise.all(Array.from({ length: last - first + 1 }, (_, i) => load(first + i)));
  const offset = start - (first - 1) * TMDB_PAGE;
  const items = pages.flatMap((r) => r?.results ?? []).slice(offset, offset + per);
  const available = Math.min(pages[0]?.total_results ?? 0, TMDB_MAX_PAGE * TMDB_PAGE);
  return { items, totalPages: Math.max(1, Math.ceil(available / per)) };
}

function knownFor(p: ListItem) {
  const dep = p.known_for_department === "Acting" ? "Актёр" : p.known_for_department === "Directing" ? "Режиссёр" : p.known_for_department;
  const titles = (p.known_for ?? []).slice(0, 2).map((k) => k.title ?? k.name).filter(Boolean);
  return [dep, titles.join(", ")].filter(Boolean).join(" · ");
}

function sortValue(it: ListItem, sort: string) {
  if (sort.startsWith("vote_average")) return it.vote_average ?? 0;
  if (sort === "new") return Date.parse(it.release_date || it.first_air_date || "1900-01-01");
  return it.popularity ?? 0;
}

function mergeGenres(a: { id: number; name: string }[], b: { id: number; name: string }[]) {
  const m = new Map<number, string>();
  for (const g of [...a, ...b]) if (!m.has(g.id)) m.set(g.id, g.name);
  return [...m].map(([id, name]) => ({ id, name })).sort((x, y) => x.name.localeCompare(y.name, "ru"));
}

function SearchSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-4 md:grid-cols-6">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-surface" />
      ))}
    </div>
  );
}
