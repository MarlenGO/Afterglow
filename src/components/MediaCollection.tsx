"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { href, key, type Card } from "@/lib/media";
import { useStore } from "@/lib/store";
import { Icon, Star } from "./Icon";
import { Poster } from "./Poster";
import { QuickRate } from "./QuickRate";

type View = "cards" | "list";
const VIEW_KEY = "afterglow:view";
const viewListeners = new Set<() => void>();

function useViewMode(): [View, (v: View) => void] {
  const view = useSyncExternalStore(
    (cb) => {
      viewListeners.add(cb);
      return () => viewListeners.delete(cb);
    },
    () => (localStorage.getItem(VIEW_KEY) === "list" ? "list" : "cards"),
    () => "cards" as View,
  );
  const set = (v: View) => {
    localStorage.setItem(VIEW_KEY, v);
    viewListeners.forEach((l) => l());
  };
  return [view, set];
}

export function ViewToggle() {
  const [view, setView] = useViewMode();
  const btn = (v: View, icon: "grid" | "rows", label: string) => (
    <button
      type="button"
      onClick={() => setView(v)}
      aria-pressed={view === v}
      aria-label={label}
      title={label}
      className={`grid size-10 place-items-center rounded-[9px] ${view === v ? "bg-line2 text-ink" : "text-muted hover:text-ink"}`}
    >
      <Icon name={icon} className="size-[18px]" />
    </button>
  );
  return (
    <div className="flex gap-1 rounded-xl bg-surface p-1">
      {btn("cards", "grid", "Карточками")}
      {btn("list", "rows", "Списком")}
    </div>
  );
}

/**
 * Сетка или список фильмов. Переключатель вида общий для всего сайта.
 * yearToggle — показать кнопку «от 2000» (по умолчанию включена).
 */
export function MediaCollection({
  cards,
  yearToggle = false,
  empty = "Ничего не нашлось",
  toolbar = true,
}: {
  cards: Card[];
  yearToggle?: boolean;
  empty?: string;
  toolbar?: boolean;
}) {
  const [view] = useViewMode();
  const [onlyNew, setOnlyNew] = useState(true);
  const { entries } = useStore();
  const shown = useMemo(() => (yearToggle && onlyNew ? cards.filter((c) => !c.year || c.year >= 2000) : cards), [cards, yearToggle, onlyNew]);
  const hidden = cards.length - shown.length;

  return (
    <div>
      {toolbar && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-muted">
            {yearToggle && (
              <button
                type="button"
                onClick={() => setOnlyNew(!onlyNew)}
                className={`h-10 rounded-[10px] border px-3.5 text-sm font-bold ${onlyNew ? "border-accent bg-accent text-accent-ink" : "border-line2 text-ink"}`}
              >
                от 2000
              </button>
            )}
            <span>
              {shown.length} шт.{hidden > 0 && ` · скрыто старых: ${hidden}`}
            </span>
          </div>
          <ViewToggle />
        </div>
      )}

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line2 p-10 text-center text-muted">{empty}</p>
      ) : view === "cards" ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:gap-5 lg:grid-cols-5 xl:grid-cols-6">
          {shown.map((c) => {
            const mine = entries[key(c.kind, c.id)]?.rating;
            return (
              <Link key={key(c.kind, c.id)} href={href(c.kind, c.id)} className="group">
                <div className="relative">
                  <Poster path={c.poster} title={c.title} className="transition group-hover:brightness-110" />
                  {c.vote ? (
                    <span className="absolute left-2 top-2 rounded-lg bg-bg/90 px-2 py-0.5 text-xs font-extrabold">{c.vote.toFixed(1)}</span>
                  ) : null}
                  {mine ? (
                    <span className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-accent px-2 py-0.5 text-xs font-extrabold text-accent-ink">
                      <Star className="size-3" />
                      {mine}
                    </span>
                  ) : null}
                </div>
                <div className="mt-2 line-clamp-2 text-[13px] font-bold leading-snug md:text-[15px]">{c.title}</div>
                <div className="mt-0.5 truncate text-xs text-muted md:text-[13px]">
                  {[c.year, c.kind === "tv" ? "сериал" : null, c.note].filter(Boolean).join(" · ")}
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {shown.map((c) => {
            const e = entries[key(c.kind, c.id)];
            return (
              <div key={key(c.kind, c.id)} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 transition hover:border-line2 md:gap-4">
                <Link href={href(c.kind, c.id)} className="flex min-w-0 flex-1 items-center gap-3 md:gap-4">
                  <Poster path={c.poster} title={c.title} size="w185" className="w-12 shrink-0 md:w-14" rounded="rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[15px] font-extrabold md:text-base">{c.title}</span>
                      {c.year && <span className="text-sm text-muted">{c.year}</span>}
                    </div>
                    <div className="mt-0.5 truncate text-[13px] text-muted">
                      {[c.kind === "tv" ? "Сериал" : "Фильм", c.genres.slice(0, 3).join(", "), c.note].filter(Boolean).join(" · ")}
                    </div>
                    {c.originalTitle && <div className="mt-0.5 hidden truncate text-xs text-muted md:block">{c.originalTitle}</div>}
                  </div>
                  <div className="hidden shrink-0 flex-col items-end gap-0.5 text-right sm:flex">
                    {c.vote ? <span className="text-sm font-extrabold">TMDB {c.vote.toFixed(1)}</span> : null}
                    {e?.views.length ? <span className="text-xs text-muted">смотрел {e.views.length}×</span> : null}
                  </div>
                </Link>
                <QuickRate card={c} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
