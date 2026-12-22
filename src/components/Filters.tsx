"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "./Icon";

type Props = {
  genres: { id: number; name: string }[];
  q: string;
  type: "all" | "movie" | "tv";
  from: number;
  to?: number;
  genre?: string;
  rating?: number;
  sort: string;
  per: number;
  perOptions: number[];
};

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR + 2 - 1920 + 1 }, (_, i) => THIS_YEAR + 2 - i);

const chipOn = "border-accent bg-accent text-accent-ink";
const chipOff = "border-line2 text-ink hover:border-muted";

export function Filters(p: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState(p.q);

  const go = (patch: Record<string, string | number | undefined>) => {
    const cur: Record<string, string | number | undefined> = { q: p.q || undefined, type: p.type, from: p.from, to: p.to, genre: p.genre, rating: p.rating, sort: p.sort, per: p.per, ...patch };
    const u = new URLSearchParams();
    if (cur.q) u.set("q", String(cur.q));
    if (cur.type && cur.type !== "all") u.set("type", String(cur.type));
    if (cur.from !== 2000) u.set("from", String(cur.from ?? 0));
    if (cur.to) u.set("to", String(cur.to));
    if (cur.per && cur.per !== p.perOptions[0]) u.set("per", String(cur.per));
    if (cur.genre) u.set("genre", String(cur.genre));
    if (cur.rating) u.set("rating", String(cur.rating));
    if (cur.sort && cur.sort !== "popularity.desc") u.set("sort", String(cur.sort));
    start(() => router.push(`/search${u.size ? "?" + u.toString() : ""}`));
  };

  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button key={label} type="button" onClick={onClick} className={`h-10 shrink-0 rounded-[10px] border px-3.5 text-sm font-bold ${on ? chipOn : chipOff}`}>
      {label}
    </button>
  );

  const label = "mb-3 text-xs font-extrabold uppercase tracking-[1.5px] text-muted";
  const select = "h-11 w-full rounded-xl border border-line2 bg-surface px-3 text-[15px] text-ink";

  return (
    <aside className={`flex w-full shrink-0 flex-col gap-6 md:w-[270px] ${pending ? "opacity-70" : ""}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: text.trim() || undefined, page: undefined });
        }}
        className="flex h-12 items-center gap-2.5 rounded-2xl border border-line2 bg-surface px-4"
      >
        <Icon name="search" className="size-5 text-muted" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Название или имя актёра"
          aria-label="Поиск по названию или актёру"
          className="w-full bg-transparent text-base outline-none placeholder:text-muted"
        />
        {p.q && (
          <button type="button" aria-label="Очистить поиск" onClick={() => { setText(""); go({ q: undefined }); }} className="text-muted hover:text-ink">
            <Icon name="x" className="size-4" />
          </button>
        )}
      </form>

      <div>
        <div className={label}>Что показать</div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {chip(p.type === "all", "Всё", () => go({ type: "all", genre: undefined }))}
          {chip(p.type === "movie", "Фильмы", () => go({ type: "movie", genre: undefined }))}
          {chip(p.type === "tv", "Сериалы", () => go({ type: "tv", genre: undefined }))}
        </div>
      </div>

      {!p.q && (
        <>
          <div>
            <div className={label}>Годы выхода</div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-xs text-muted">с</span>
                <select
                  className={select}
                  value={p.from}
                  aria-label="Год с"
                  onChange={(e) => {
                    const from = Number(e.target.value);
                    go({ from, to: p.to && from && p.to < from ? undefined : p.to });
                  }}
                >
                  <option value={0}>любого</option>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-muted">по</span>
                <select className={select} value={p.to ?? ""} aria-label="Год по" onChange={(e) => go({ to: e.target.value ? Number(e.target.value) : undefined })}>
                  <option value="">сейчас</option>
                  {YEARS.filter((y) => !p.from || y >= p.from).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="no-scrollbar mt-2.5 flex flex-wrap gap-2">
              {[
                ["Все", 0, undefined],
                ["2000-е", 2000, 2009],
                ["2010-е", 2010, 2019],
                ["2020-е", 2020, undefined],
                ["от 2000", 2000, undefined],
                ["Последние 3 года", THIS_YEAR - 2, undefined],
              ].map(([l, f, t]) =>
                chip(p.from === f && p.to === t, String(l), () => go({ from: f as number, to: t as number | undefined })),
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-1 md:gap-6">
            <label className="block">
              <div className={label}>Жанр</div>
              <select className={select} value={p.genre ?? ""} onChange={(e) => go({ genre: e.target.value || undefined })}>
                <option value="">Любой</option>
                {p.genres.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name.charAt(0).toUpperCase() + g.name.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <div className={label}>Рейтинг TMDB</div>
              <select className={select} value={p.rating ?? ""} onChange={(e) => go({ rating: e.target.value ? Number(e.target.value) : undefined })}>
                <option value="">Любой</option>
                <option value="6">от 6</option>
                <option value="7">от 7</option>
                <option value="8">от 8</option>
              </select>
            </label>
            <label className="col-span-2 block md:col-span-1">
              <div className={label}>Сортировка</div>
              <select className={select} value={p.sort} onChange={(e) => go({ sort: e.target.value })}>
                <option value="popularity.desc">Популярные</option>
                <option value="vote_average.desc">По рейтингу</option>
                <option value="new">Новинки</option>
              </select>
            </label>
            <label className="col-span-2 block md:col-span-1">
              <div className={label}>Показывать по</div>
              <select className={select} value={p.per} onChange={(e) => go({ per: Number(e.target.value) })}>
                {p.perOptions.map((n) => (
                  <option key={n} value={n}>
                    {n} на странице
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
      {p.q && <p className="text-sm leading-relaxed text-muted">Ищу и по названиям, и по людям: напиши имя актёра или режиссёра — он появится сверху, а в его карточке будут все фильмы.</p>}
    </aside>
  );
}
