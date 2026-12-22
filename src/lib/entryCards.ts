import type { Card } from "./media";
import type { Entry } from "./store";

export function entryToCard(e: Entry, note?: string): Card {
  return { kind: e.kind, id: e.id, title: e.title, year: e.year, poster: e.poster, genres: e.genres ?? [], note };
}

export function lastView(e: Entry) {
  return e.views[0]?.date;
}

export function daysSince(iso: string | undefined, now = Date.now()) {
  if (!iso) return Infinity;
  return Math.floor((now - Date.parse(iso)) / 86_400_000);
}

export function agoText(iso?: string) {
  const d = daysSince(iso);
  if (!Number.isFinite(d)) return "давно";
  if (d < 1) return "сегодня";
  if (d < 30) return `${d} дн. назад`;
  if (d < 365) return `${Math.floor(d / 30)} мес. назад`;
  const y = Math.floor(d / 365);
  return `${y} ${y === 1 ? "год" : y < 5 ? "года" : "лет"} назад`;
}
