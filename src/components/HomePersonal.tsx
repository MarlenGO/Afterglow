"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { agoText, daysSince, entryToCard, lastView } from "@/lib/entryCards";
import { href, key, plural } from "@/lib/media";
import { useStore, watchedEpisodes, type Entry } from "@/lib/store";
import { Icon, Star } from "./Icon";
import { MediaCollection } from "./MediaCollection";
import { Poster } from "./Poster";

/** Личная часть главной: что пересмотреть, что досмотреть, мои шедевры. */
export function HomePersonal() {
  const { entries } = useStore();
  const all = useMemo(() => Object.values(entries), [entries]);
  const best = useMemo(() => all.filter((e) => (e.rating ?? 0) >= 9).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)), [all]);
  // Кандидаты на пересмотр: оценка 9–10 и давно не смотрел — сначала самые «забытые».
  const rewatch = useMemo(() => best.filter((e) => e.kind === "movie").sort((a, b) => daysSince(lastView(b)) - daysSince(lastView(a))), [best]);
  const watching = all.filter((e) => e.status === "watching").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const [shift, setShift] = useState(0);

  if (all.length === 0) return <Welcome />;

  const pick = rewatch.length ? rewatch[shift % rewatch.length] : undefined;

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-4 pb-12 pt-6 md:px-14 md:pt-10">
      {pick && <RewatchHero e={pick} canShuffle={rewatch.length > 1} onShuffle={() => setShift(shift + 1)} />}

      {watching.length > 0 && (
        <section>
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-2xl font-extrabold">Продолжить сериалы</h2>
            <Link href="/lists?tab=watching" className="text-[15px] font-semibold text-accent">
              Все {watching.length}
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {watching.slice(0, 8).map((e) => (
              <Link key={key(e.kind, e.id)} href={href(e.kind, e.id)} className="flex gap-3.5 rounded-[18px] border border-line bg-surface p-3 hover:border-line2">
                <Poster path={e.poster} title={e.title} size="w185" className="w-[72px] shrink-0" rounded="rounded-[10px]" />
                <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
                  <div className="truncate text-base font-extrabold">{e.title}</div>
                  <div className="text-sm text-muted">
                    {watchedEpisodes(e)} {plural(watchedEpisodes(e), "серия", "серии", "серий")} отмечено
                  </div>
                  <div className="text-sm text-muted">{lastEpisode(e)}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {best.length > 0 && (
        <section>
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-2xl font-extrabold">
              Мои шедевры <span className="font-semibold text-muted">· оценка 9–10</span>
            </h2>
            <Link href="/lists?tab=best" className="text-[15px] font-semibold text-accent">
              Весь список
            </Link>
          </div>
          <MediaCollection cards={best.slice(0, 12).map((e) => entryToCard(e, e.views.length > 1 ? `смотрел ${e.views.length} раза` : undefined))} toolbar={false} />
        </section>
      )}
    </div>
  );
}

function RewatchHero({ e, canShuffle, onShuffle }: { e: Entry; canShuffle: boolean; onShuffle: () => void }) {
  return (
    <section className="flex flex-col-reverse gap-6 rounded-[28px] border border-line bg-raised p-6 md:flex-row md:items-center md:gap-12 md:p-12">
      <div className="min-w-0 flex-1">
        <div className="inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[1.5px] text-accent">
          <Icon name="replay" className="size-4" strokeWidth={2.2} />
          Пора пересмотреть
        </div>
        <h1 className="mt-4 text-4xl font-extrabold leading-none tracking-tight md:text-7xl">{e.title}</h1>
        <div className="mt-3 text-[17px] text-soft">{[e.year, e.genres?.slice(0, 2).join(", ")].filter(Boolean).join(" · ")}</div>
        <div className="my-7 flex flex-wrap gap-7">
          <Stat label="Моя оценка" value={<span className="text-accent">{e.rating}<span className="text-base text-muted">/10</span></span>} />
          <Stat label="Смотрел" value={`${e.views.length} ${plural(e.views.length, "раз", "раза", "раз")}`} />
          <Stat label="Последний раз" value={agoText(lastView(e))} />
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href={href(e.kind, e.id)} className="inline-flex h-[52px] items-center rounded-[14px] bg-accent px-7 text-base font-extrabold text-accent-ink hover:bg-accent-hover">
            Открыть фильм
          </Link>
          {canShuffle && (
            <button type="button" onClick={onShuffle} className="h-[52px] rounded-[14px] border border-[#44444c] px-6 text-base font-bold hover:border-muted">
              Другой шедевр
            </button>
          )}
        </div>
      </div>
      <Poster path={e.poster} title={e.title} size="w500" className="w-40 shrink-0 shadow-[0_20px_60px_rgba(0,0,0,.6)] md:w-64" rounded="rounded-2xl" />
    </section>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[13px] text-muted">{label}</div>
      <div className="text-2xl font-extrabold md:text-[28px]">{value}</div>
    </div>
  );
}

function Welcome() {
  return (
    <section className="mx-auto max-w-[1440px] px-4 pb-12 pt-8 md:px-14 md:pt-14">
      <div className="rounded-[28px] border border-line bg-raised p-7 md:p-12">
        <div className="text-[13px] font-bold uppercase tracking-[1.5px] text-accent">Добро пожаловать</div>
        <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">Отметь любимые фильмы — и Afterglow напомнит их пересмотреть</h1>
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-soft">
          Найди фильм или сериал, поставь оценку из 10 и отметь просмотр. Шедевры с оценкой 9–10 будут появляться здесь, когда ты давно их не видел.
        </p>
        <Link href="/search" className="mt-7 inline-flex h-[52px] items-center gap-2 rounded-[14px] bg-accent px-7 text-base font-extrabold text-accent-ink hover:bg-accent-hover">
          <Icon name="search" className="size-5" />
          Найти фильм
        </Link>
        <div className="mt-8 flex items-center gap-2 text-sm text-muted">
          <Star className="size-4 text-accent" /> Войди в профиле — и отметки будут одинаковыми на телефоне и компьютере.
        </div>
      </div>
    </section>
  );
}

function lastEpisode(e: Entry) {
  const seasons = Object.keys(e.episodes ?? {}).map(Number).sort((a, b) => b - a);
  if (!seasons.length) return "серии ещё не отмечены";
  const s = seasons[0];
  const eps = e.episodes![s];
  return `последняя: S${s} · E${eps[eps.length - 1]}`;
}
