import "server-only";
import { getGenres, type ListItem } from "./tmdb";
import { yearOf, type Card } from "./media";

/** Превращает ответы TMDB в карточки с названиями жанров. */
export async function toCards(items: ListItem[], fallbackKind?: "movie" | "tv"): Promise<Card[]> {
  const [mg, tg] = await Promise.all([getGenres("movie"), getGenres("tv")]);
  const names = new Map<number, string>([...mg, ...tg].map((g) => [g.id, g.name]));
  const seen = new Set<string>();
  const out: Card[] = [];
  for (const it of items) {
    const kind = (it.media_type === "movie" || it.media_type === "tv" ? it.media_type : fallbackKind) as "movie" | "tv" | undefined;
    if (!kind) continue;
    const k = `${kind}:${it.id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const title = (kind === "movie" ? it.title : it.name) ?? it.title ?? it.name ?? "Без названия";
    const original = kind === "movie" ? it.original_title : it.original_name;
    out.push({
      kind,
      id: it.id,
      title,
      originalTitle: original && original !== title ? original : undefined,
      year: yearOf(kind === "movie" ? it.release_date : it.first_air_date),
      poster: it.poster_path,
      genres: (it.genre_ids ?? []).map((id) => names.get(id)).filter((n): n is string => Boolean(n)).map(cap),
      vote: it.vote_count && it.vote_count > 20 ? it.vote_average : undefined,
      overview: it.overview,
      note: it.character ? `роль: ${it.character}` : it.job ? it.job : undefined,
    });
  }
  return out;
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
