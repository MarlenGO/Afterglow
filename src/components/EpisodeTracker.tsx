"use client";

import { useState } from "react";
import { formatDate } from "@/lib/media";
import { actions, useEntry, watchedEpisodes, type Meta } from "@/lib/store";
import { Icon } from "./Icon";
import { PushCard } from "./PushCard";

export type SeasonData = {
  n: number;
  name: string;
  episodes: { n: number; name: string; airDate: string | null; runtime: number | null }[];
};

/** Сезоны и серии с галочками. Даты сравниваются с сегодняшним днём в браузере. */
export function EpisodeTracker({ meta, seasons, today }: { meta: Meta; seasons: SeasonData[]; today: string }) {
  const e = useEntry(meta.kind, meta.id);
  const watched = e?.episodes ?? {};
  const firstUnfinished = seasons.find((s) => (watched[s.n]?.length ?? 0) < s.episodes.filter((x) => aired(x.airDate, today)).length);
  const [season, setSeason] = useState<number>(firstUnfinished?.n ?? seasons[0]?.n ?? 1);
  const cur = seasons.find((s) => s.n === season) ?? seasons[0];
  if (!cur) return <p className="text-muted">Сезонов пока нет.</p>;

  const set = new Set(watched[cur.n] ?? []);
  const airedHere = cur.episodes.filter((x) => aired(x.airDate, today)).map((x) => x.n);
  const allDone = airedHere.length > 0 && airedHere.every((n) => set.has(n));

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto rounded-[14px] bg-surface p-1.5">
          {seasons.map((s) => {
            const done = (watched[s.n]?.length ?? 0) > 0 && (watched[s.n]?.length ?? 0) >= s.episodes.filter((x) => aired(x.airDate, today)).length;
            return (
              <button
                key={s.n}
                type="button"
                onClick={() => setSeason(s.n)}
                className={`h-10 shrink-0 rounded-[10px] px-4 text-[15px] font-bold ${s.n === cur.n ? "bg-line2 text-ink" : "text-muted hover:text-ink"}`}
              >
                Сезон {s.n}
                {done && <span className="ml-1.5 text-accent">✓</span>}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => actions.setSeason(meta, cur.n, allDone ? [] : airedHere)}
          className="text-[15px] font-bold text-accent hover:text-accent-hover"
        >
          {allDone ? "Снять отметки сезона" : "Отметить весь сезон"}
        </button>
      </div>

      <div className="flex flex-col gap-2">
        {cur.episodes.map((ep) => {
          const on = set.has(ep.n);
          const out = aired(ep.airDate, today);
          return (
            <button
              key={ep.n}
              type="button"
              disabled={!out}
              onClick={() => actions.toggleEpisode(meta, cur.n, ep.n)}
              className={`flex w-full items-center gap-3 rounded-[14px] border border-line bg-surface px-3.5 py-3 text-left md:gap-4 md:px-4 ${out ? "hover:border-line2" : "opacity-60"}`}
            >
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${on ? "border-accent bg-accent text-accent-ink" : "border-[#44444c] text-transparent"}`}
              >
                <Icon name="check" className="size-3.5" strokeWidth={3.5} />
              </span>
              <span className="w-10 shrink-0 font-extrabold text-muted md:w-14">E{ep.n}</span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{ep.name}</span>
              <span className="hidden w-28 text-sm text-muted sm:block">{out ? formatDate(ep.airDate) : ep.airDate ? `выйдет ${formatDate(ep.airDate)}` : "дата неизвестна"}</span>
              <span className="w-14 text-right text-sm text-muted">{ep.runtime ? `${ep.runtime} мин` : ""}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function SeriesProgress({ meta, totalAired }: { meta: Meta; totalAired: number }) {
  const e = useEntry(meta.kind, meta.id);
  const done = watchedEpisodes(e);
  const pct = totalAired ? Math.min(100, Math.round((done / totalAired) * 100)) : 0;
  return (
    <div className="min-w-[220px] rounded-[14px] border border-[#34343b] bg-bg/70 px-4 py-2.5">
      <div className="text-xs text-muted">Просмотрено</div>
      <div className="text-2xl font-extrabold">
        {done} из {totalAired}
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-line2">
        <div className="h-1.5 rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function NotifyToggle({ meta, hint }: { meta: Meta; hint: string }) {
  const e = useEntry(meta.kind, meta.id);
  const on = Boolean(e?.notify);
  return (
    <section className="rounded-[22px] border border-line bg-surface p-5 md:p-6">
      <button type="button" onClick={() => actions.setNotify(meta, !on)} className="flex w-full items-center gap-4 text-left">
        <Icon name="bell" className={`size-6 shrink-0 ${on ? "text-accent" : "text-muted"}`} />
        <span className="flex-1">
          <span className="block text-[15px] font-extrabold">{on ? "Слежу за новыми сезонами" : "Сообщить о новом сезоне"}</span>
          <span className="mt-0.5 block text-sm text-muted">{hint}</span>
        </span>
        <span className={`relative h-[26px] w-11 shrink-0 rounded-full transition ${on ? "bg-accent" : "bg-[#3a3a42]"}`}>
          <span className={`absolute top-[3px] size-5 rounded-full bg-white transition-all ${on ? "left-[21px]" : "left-[3px]"}`} />
        </span>
      </button>
      {on && (
        <div className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-muted">
          Пришлю уведомление на телефон, когда анонсируют или выпустят новый сезон.
          <div className="mt-2 empty:hidden">
            <PushCard compact />
          </div>
        </div>
      )}
    </section>
  );
}

function aired(date: string | null, today: string) {
  return Boolean(date && date <= today);
}
