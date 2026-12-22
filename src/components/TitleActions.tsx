"use client";

import { useState } from "react";
import { formatDate, plural } from "@/lib/media";
import { actions, useEntry, useStore, type Meta, type Status } from "@/lib/store";
import { Icon, Star } from "./Icon";

const btn = "inline-flex h-12 items-center gap-2 rounded-[14px] px-5 text-[15px] font-bold transition";
const ghost = `${btn} border border-[#44444c] bg-bg/60 text-ink hover:border-muted`;

/* ---------- Кнопки под названием ---------- */

export function ActionBar({ meta }: { meta: Meta }) {
  const e = useEntry(meta.kind, meta.id);
  const [open, setOpen] = useState(false);
  const status = e?.status;
  const toggle = (s: Status) => actions.setStatus(meta, status === s ? undefined : s);

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-2.5">
        {meta.kind === "movie" ? (
          <button type="button" onClick={() => setOpen(!open)} className={`${btn} bg-accent text-accent-ink hover:bg-accent-hover`}>
            <Icon name={e?.views.length ? "replay" : "plus"} className="size-[18px]" strokeWidth={2.6} />
            {e?.views.length ? "Посмотрел ещё раз" : "Посмотрел"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => toggle("watching")}
            className={status === "watching" ? `${btn} bg-accent text-accent-ink` : `${btn} bg-accent text-accent-ink hover:bg-accent-hover`}
          >
            <Icon name={status === "watching" ? "check" : "play"} className="size-[18px]" strokeWidth={2.6} />
            {status === "watching" ? "Смотрю" : "Начал смотреть"}
          </button>
        )}
        <button type="button" onClick={() => toggle("want")} className={status === "want" ? `${btn} border border-accent bg-accent/15 text-accent` : ghost}>
          <Icon name={status === "want" ? "check" : "bell"} className="size-[18px]" />
          {status === "want" ? "В «Хочу посмотреть»" : "Хочу посмотреть"}
        </button>
        {meta.kind === "tv" && (
          <>
            <button type="button" onClick={() => toggle("watched")} className={status === "watched" ? `${btn} border border-good bg-good/10 text-good` : ghost}>
              {status === "watched" ? "Досмотрел ✓" : "Досмотрел"}
            </button>
            <button type="button" onClick={() => toggle("dropped")} className={status === "dropped" ? `${btn} border border-muted bg-surface text-soft` : ghost}>
              {status === "dropped" ? "Брошен" : "Бросил"}
            </button>
          </>
        )}
      </div>
      {open && <AddViewForm meta={meta} onDone={() => setOpen(false)} />}
    </div>
  );
}

function AddViewForm({ meta, onDone }: { meta: Meta; onDone: () => void }) {
  const e = useEntry(meta.kind, meta.id);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rating, setRating] = useState<number | undefined>(e?.rating);
  const [note, setNote] = useState("");
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        actions.addView(meta, { date, rating, note });
        onDone();
      }}
      className="mt-4 max-w-xl rounded-2xl border border-line2 bg-bg/90 p-5"
    >
      <div className="text-lg font-extrabold">{e?.views.length ? "Ещё один просмотр" : "Отметить просмотр"}</div>
      <label className="mt-4 block text-sm text-muted">
        Когда
        <input type="date" value={date} onChange={(ev) => setDate(ev.target.value)} className="mt-1.5 block h-11 rounded-xl border border-line2 bg-surface px-3 text-ink" />
      </label>
      <div className="mt-4 text-sm text-muted">Оценка</div>
      <Stars value={rating} onChange={setRating} size="size-7" />
      <label className="mt-4 block text-sm text-muted">
        Заметка (необязательно)
        <textarea
          value={note}
          onChange={(ev) => setNote(ev.target.value)}
          rows={2}
          placeholder="С кем смотрел, что зацепило…"
          className="mt-1.5 block w-full rounded-xl border border-line2 bg-surface p-3 text-ink placeholder:text-muted"
        />
      </label>
      <div className="mt-4 flex gap-2">
        <button type="submit" className={`${btn} bg-accent text-accent-ink`}>
          Сохранить
        </button>
        <button type="button" onClick={onDone} className={ghost}>
          Отмена
        </button>
      </div>
    </form>
  );
}

/* ---------- Звёзды 1–10 ---------- */

export function Stars({ value, onChange, size = "size-8" }: { value?: number; onChange: (v: number | undefined) => void; size?: string }) {
  const [hover, setHover] = useState<number>();
  const shown = hover ?? value ?? 0;
  return (
    <div className="mt-2 flex flex-wrap" onMouseLeave={() => setHover(undefined)} role="radiogroup" aria-label="Оценка от 1 до 10">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} из 10`}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(value === n ? undefined : n)}
          className={`p-0.5 ${n <= shown ? "text-accent" : "text-line2"}`}
        >
          <Star className={size} />
        </button>
      ))}
    </div>
  );
}

export function RatingCard({ meta }: { meta: Meta }) {
  const e = useEntry(meta.kind, meta.id);
  return (
    <section className="rounded-[22px] border border-line bg-surface p-5 md:p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-extrabold md:text-xl">Моя оценка</h2>
        <div className="text-2xl font-extrabold text-accent md:text-3xl">
          {e?.rating ?? "—"}
          <span className="text-base text-muted">/10</span>
        </div>
      </div>
      <Stars value={e?.rating} onChange={(r) => actions.setRating(meta, r)} size="size-7 md:size-9" />
      <p className="mt-2 text-sm text-muted">Нажми на звезду. Если поменяешь оценку при пересмотре — старая останется в истории.</p>
    </section>
  );
}

/* ---------- История просмотров ---------- */

export function HistoryCard({ meta }: { meta: Meta }) {
  const e = useEntry(meta.kind, meta.id);
  const views = e?.views ?? [];
  if (!views.length) return null;
  const total = meta.runtime ? views.length * meta.runtime : 0;
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-xl font-extrabold md:text-2xl">История просмотров</h2>
        <span className="text-sm text-muted">
          {views.length} {plural(views.length, "просмотр", "просмотра", "просмотров")}
          {total ? ` · ${Math.floor(total / 60)} ч ${total % 60} мин` : ""}
        </span>
      </div>
      {views.map((v) => (
        <div key={v.id} className="group flex items-start gap-4 border-t border-line py-4">
          <span className="mt-1 size-3.5 shrink-0 rounded-full border-[3px] border-accent" />
          <div className="w-28 shrink-0 text-[15px] font-extrabold md:w-36">{formatDate(v.date)}</div>
          <div className="min-w-0 flex-1 text-[15px] italic leading-relaxed text-soft">{v.note ? `«${v.note}»` : <span className="not-italic text-muted">без заметки</span>}</div>
          {v.rating ? <div className="text-lg font-extrabold text-accent">{v.rating}</div> : null}
          <button
            type="button"
            aria-label="Удалить этот просмотр"
            onClick={() => confirm("Удалить этот просмотр из истории?") && actions.removeView(meta, v.id)}
            className="text-muted opacity-60 hover:text-ink group-hover:opacity-100"
          >
            <Icon name="trash" className="size-4" />
          </button>
        </div>
      ))}
    </section>
  );
}

/* ---------- Мои списки ---------- */

export function ListsCard({ meta }: { meta: Meta }) {
  const { lists } = useStore();
  const e = useEntry(meta.kind, meta.id);
  const [name, setName] = useState("");
  return (
    <section className="rounded-[22px] border border-line bg-surface p-5 md:p-6">
      <h2 className="mb-3.5 text-lg font-extrabold">В моих списках</h2>
      <div className="flex flex-wrap gap-2 text-sm font-bold">
        {lists.map((l) => {
          const on = e?.lists.includes(l.id);
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => actions.toggleList(meta, l.id)}
              className={`rounded-full px-3 py-2 ${on ? "bg-accent-dim text-accent" : "border border-line2 text-soft hover:text-ink"}`}
            >
              {on ? "✓ " : "+ "}
              {l.name}
            </button>
          );
        })}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          const l = actions.createList(name);
          if (l) actions.toggleList(meta, l.id);
          setName("");
        }}
      >
        <input
          value={name}
          onChange={(ev) => setName(ev.target.value)}
          placeholder="Новый список, например «Нолан»"
          aria-label="Название нового списка"
          className="h-10 min-w-0 flex-1 rounded-xl border border-line2 bg-bg px-3 text-sm placeholder:text-muted"
        />
        <button type="submit" className="h-10 rounded-xl bg-line2 px-3 text-sm font-bold">
          Создать
        </button>
      </form>
    </section>
  );
}
