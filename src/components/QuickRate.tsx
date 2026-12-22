"use client";

import { useEffect, useRef, useState } from "react";
import type { Card } from "@/lib/media";
import { actions, useEntry } from "@/lib/store";
import { Star } from "./Icon";

/** Маленькая кнопка оценки: по клику открывается окошко с 10 звёздами. Без даты и заметок. */
export function QuickRate({ card }: { card: Card }) {
  const e = useEntry(card.kind, card.id);
  const rating = e?.rating;
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<number>();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (ev: MouseEvent | KeyboardEvent) => {
      if (ev instanceof KeyboardEvent ? ev.key === "Escape" : !box.current?.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const rate = (n: number | undefined) => {
    actions.setRating({ kind: card.kind, id: card.id, title: card.title, poster: card.poster, year: card.year, genres: card.genres }, n);
    setOpen(false);
  };
  const shown = hover ?? rating ?? 0;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={rating ? `Моя оценка ${rating}, изменить` : "Оценить"}
        className={`flex h-10 min-w-10 items-center justify-center gap-1 rounded-xl px-2.5 text-sm font-extrabold transition ${
          rating ? "bg-accent text-accent-ink hover:bg-accent-hover" : "border border-line2 text-muted hover:border-accent hover:text-accent"
        }`}
      >
        <Star className="size-4" />
        {rating ?? null}
      </button>
      {open && (
        <div className="fixed inset-x-3 bottom-24 z-50 rounded-2xl border border-line2 bg-raised p-3 shadow-[0_16px_40px_rgba(0,0,0,.7)] sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-12 sm:z-30">
          <div className="mb-1.5 flex items-baseline justify-between gap-6 px-0.5">
            <span className="min-w-0 truncate text-xs font-extrabold uppercase tracking-[1.2px] text-muted">
              <span className="sm:hidden">{card.title} · </span>Оценка
            </span>
            <span className="text-lg font-extrabold text-accent">
              {shown || "—"}
              <span className="text-xs text-muted">/10</span>
            </span>
          </div>
          <div className="flex justify-between sm:justify-start" onMouseLeave={() => setHover(undefined)} role="radiogroup" aria-label="Оценка от 1 до 10">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} из 10`}
                onMouseEnter={() => setHover(n)}
                onClick={() => rate(n)}
                className={`p-[3px] ${n <= shown ? "text-accent" : "text-line2"}`}
              >
                <Star className="size-[22px]" />
              </button>
            ))}
          </div>
          {rating && (
            <button type="button" onClick={() => rate(undefined)} className="mt-1.5 w-full rounded-lg py-1.5 text-xs font-bold text-muted hover:bg-surface hover:text-ink">
              Убрать оценку
            </button>
          )}
        </div>
      )}
    </div>
  );
}
