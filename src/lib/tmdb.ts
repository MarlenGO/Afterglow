import "server-only";
import { cacheLife } from "next/cache";

/**
 * Доступ к TMDB. Ключ берётся из .env.local:
 *   TMDB_TOKEN   — «Ключ доступа к API (v4)», длинный токен (предпочтительно)
 *   TMDB_API_KEY — короткий «Ключ API (v3)», если токена нет
 * Без ключа функции возвращают null, а страницы показывают подсказку.
 */

const API = "https://api.themoviedb.org/3";
const LANG = "ru-RU";
export const WATCH_REGION = process.env.WATCH_REGION || "KZ";

export type MediaType = "movie" | "tv";

export function hasTmdbKey() {
  return Boolean(process.env.TMDB_TOKEN || process.env.TMDB_API_KEY);
}

async function tmdb<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T | null> {
  const token = process.env.TMDB_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;
  if (!token && !apiKey) return null;

  const url = new URL(API + path);
  url.searchParams.set("language", LANG);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  }
  if (!token && apiKey) url.searchParams.set("api_key", apiKey);

  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}`, accept: "application/json" } : { accept: "application/json" },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`TMDB ${res.status} на ${path}`);
  return (await res.json()) as T;
}

/** Свежие данные сериала без кэша — для ежедневной проверки новых сезонов. */
export async function getTvFresh(id: number) {
  return tmdb<TvDetails>(`/tv/${id}`);
}

/* ---------- Типы ответов (только нужные поля) ---------- */

export type Genre = { id: number; name: string };

export type ListItem = {
  id: number;
  media_type?: "movie" | "tv" | "person";
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
  backdrop_path?: string | null;
  profile_path?: string | null;
  genre_ids?: number[];
  vote_average?: number;
  vote_count?: number;
  overview?: string;
  known_for_department?: string;
  known_for?: ListItem[];
  popularity?: number;
  character?: string;
  job?: string;
  episode_count?: number;
};

export type Paged<T> = { page: number; results: T[]; total_pages: number; total_results: number };

export type Person = { id: number; name: string; profile_path: string | null; character?: string; job?: string; department?: string; order?: number };

export type Provider = { provider_id: number; provider_name: string; logo_path: string };
export type Providers = { link?: string; flatrate?: Provider[]; rent?: Provider[]; buy?: Provider[]; free?: Provider[]; ads?: Provider[] };

type Common = {
  id: number;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  genres: Genre[];
  vote_average: number;
  vote_count: number;
  tagline?: string;
  production_countries?: { iso_3166_1: string; name: string }[];
  credits?: { cast: Person[]; crew: Person[] };
  videos?: { results: { key: string; site: string; type: string; name: string; iso_639_1: string }[] };
  similar?: Paged<ListItem>;
  recommendations?: Paged<ListItem>;
  "watch/providers"?: { results: Record<string, Providers> };
  external_ids?: { imdb_id?: string | null };
};

export type MovieDetails = Common & {
  title: string;
  original_title: string;
  release_date: string;
  runtime: number | null;
  imdb_id?: string | null;
};

export type SeasonSummary = { season_number: number; name: string; episode_count: number; air_date: string | null; poster_path: string | null };

export type TvDetails = Common & {
  name: string;
  original_name: string;
  first_air_date: string;
  last_air_date: string | null;
  status: string;
  in_production: boolean;
  number_of_seasons: number;
  number_of_episodes: number;
  episode_run_time: number[];
  seasons: SeasonSummary[];
  created_by: { id: number; name: string }[];
  networks: { id: number; name: string }[];
  next_episode_to_air: { air_date: string; season_number: number; episode_number: number; name: string } | null;
  last_episode_to_air: { air_date: string; season_number: number; episode_number: number; name: string } | null;
};

export type Episode = { id: number; episode_number: number; name: string; air_date: string | null; runtime: number | null; overview: string; still_path: string | null; vote_average: number };
export type SeasonDetails = { season_number: number; name: string; episodes: Episode[] };

export type PersonDetails = {
  id: number;
  name: string;
  also_known_as: string[];
  biography: string;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  profile_path: string | null;
  known_for_department: string;
  combined_credits?: { cast: ListItem[]; crew: ListItem[] };
};

/* ---------- Запросы. Всё кэшируется, чтобы не дёргать TMDB на каждый клик ---------- */

export async function getGenres(type: MediaType) {
  "use cache";
  cacheLife("weeks");
  const data = await tmdb<{ genres: Genre[] }>(`/genre/${type}/list`);
  return data?.genres ?? [];
}

export async function getTrending(type: MediaType) {
  "use cache";
  cacheLife("hours");
  return tmdb<Paged<ListItem>>(`/trending/${type}/week`);
}

export type DiscoverParams = {
  type: MediaType;
  from?: number;
  to?: number;
  genre?: string;
  minRating?: number;
  sort?: string;
  page?: number;
};

export async function discover(p: DiscoverParams) {
  "use cache";
  cacheLife("hours");
  const dateKey = p.type === "movie" ? "primary_release_date" : "first_air_date";
  return tmdb<Paged<ListItem>>(`/discover/${p.type}`, {
    [`${dateKey}.gte`]: p.from ? `${p.from}-01-01` : undefined,
    [`${dateKey}.lte`]: p.to ? `${p.to}-12-31` : undefined,
    with_genres: p.genre,
    "vote_average.gte": p.minRating,
    "vote_count.gte": p.minRating ? 300 : 50,
    sort_by: p.sort === "new" ? `${dateKey}.desc` : p.sort || "popularity.desc",
    page: p.page || 1,
    include_adult: "false",
  });
}

export async function searchMulti(query: string, page = 1) {
  "use cache";
  cacheLife("hours");
  return tmdb<Paged<ListItem>>(`/search/multi`, { query, page, include_adult: "false" });
}

export async function getMovie(id: number) {
  "use cache";
  cacheLife("days");
  return tmdb<MovieDetails>(`/movie/${id}`, {
    append_to_response: "credits,videos,similar,recommendations,watch/providers,external_ids",
    include_video_language: "ru,en",
  });
}

export async function getTv(id: number) {
  "use cache";
  cacheLife("hours");
  return tmdb<TvDetails>(`/tv/${id}`, {
    append_to_response: "credits,videos,similar,recommendations,watch/providers,external_ids",
    include_video_language: "ru,en",
  });
}

export async function getSeason(tvId: number, season: number) {
  "use cache";
  cacheLife("hours");
  return tmdb<SeasonDetails>(`/tv/${tvId}/season/${season}`);
}

export async function getPerson(id: number) {
  "use cache";
  cacheLife("days");
  return tmdb<PersonDetails>(`/person/${id}`, { append_to_response: "combined_credits" });
}
