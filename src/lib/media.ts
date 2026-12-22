/** Общие типы и помощники, которые нужны и на сервере, и в браузере. */

export type Kind = "movie" | "tv";

/** Карточка фильма или сериала — то, что показывают сетки и списки. */
export type Card = {
  kind: Kind;
  id: number;
  title: string;
  originalTitle?: string;
  year?: number;
  poster: string | null;
  genres: string[];
  vote?: number;
  overview?: string;
  note?: string; // доп. подпись: роль актёра, «советует Дана» и т.п.
};

export const IMG = "https://image.tmdb.org/t/p/";

export function img(path: string | null | undefined, size: "w92" | "w185" | "w342" | "w500" | "w780" | "w1280" | "original" = "w342") {
  return path ? `${IMG}${size}${path}` : null;
}

export function yearOf(date?: string | null) {
  if (!date) return undefined;
  const y = Number(date.slice(0, 4));
  return Number.isFinite(y) && y > 0 ? y : undefined;
}

export function key(kind: Kind, id: number) {
  return `${kind}:${id}`;
}

export function href(kind: Kind, id: number) {
  return kind === "movie" ? `/movie/${id}` : `/tv/${id}`;
}

/** Ссылка на поиск в VK Видео. На телефоне с установленным приложением откроется приложение. */
export function vkVideoUrl(title: string, year?: number) {
  const q = year ? `${title} ${year}` : title;
  return `https://vkvideo.ru/?q=${encodeURIComponent(q)}`;
}

export function formatRuntime(min?: number | null) {
  if (!min) return undefined;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} ч ${m} мин` : `${m} мин`;
}

const MONTHS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

export function formatDate(iso?: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m) return iso;
  return `${d ? d + " " : ""}${MONTHS[m - 1]} ${y}`;
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
