"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { entryToCard, lastView } from "@/lib/entryCards";
import { formatDate } from "@/lib/media";
import { actions, useStore, type Entry } from "@/lib/store";
import { MediaCollection } from "./MediaCollection";

type Sort = "rating" | "date" | "times";

const BUILT_IN: { id: string; label: string; sub: string; test: (e: Entry) => boolean }[] = [
  { id: "watched", label: "Посмотрено", sub: "Всё, что отмечено просмотренным", test: (e) => e.views.length > 0 || e.status === "watched" },
  { id: "watching", label: "Смотрю", sub: "Сериалы в процессе", test: (e) => e.status === "watching" },
  { id: "want", label: "Хочу посмотреть", sub: "Отложено на потом", test: (e) => e.status === "want" },
  { id: "best", label: "Шедевры", sub: "Оценка 9–10 — то, что пересматриваю", test: (e) => (e.rating ?? 0) >= 9 },
  { id: "follow", label: "Жду новый сезон", sub: "Сериалы с включённым уведомлением", test: (e) => Boolean(e.notify) },
  { id: "dropped", label: "Брошено", sub: "Не зашло — и ладно", test: (e) => e.status === "dropped" },
];

export function ListsView() {
  const { entries, lists } = useStore();
  const router = useRouter();
  const tab = useSearchParams().get("tab") || "watched";
  const [sort, setSort] = useState<Sort>("date");
  const [kind, setKind] = useState<"all" | "movie" | "tv">("all");
  const all = useMemo(() => Object.values(entries), [entries]);

  const builtIn = BUILT_IN.find((b) => b.id === tab);
  const custom = lists.find((l) => l.id === tab);
  const title = builtIn?.label ?? custom?.name ?? "Посмотрено";
  const sub = builtIn?.sub ?? (custom ? "Мой список" : "");
  const test = builtIn?.test ?? (custom ? (e: Entry) => e.lists.includes(custom.id) : BUILT_IN[0].test);

  const items = all
    .filter(test)
    .filter((e) => kind === "all" || e.kind === kind)
    .sort((a, b) => {
      if (sort === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
      if (sort === "times") return b.views.length - a.views.length;
      return (lastView(b) ?? b.updatedAt).localeCompare(lastView(a) ?? a.updatedAt);
    });

  const go = (id: string) => router.push(`/lists?tab=${id}`);
  const tabBtn = (id: string, label: string, count: number) => (
    <button
      key={id}
      type="button"
      onClick={() => go(id)}
      className={`flex h-12 shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 text-left text-[15px] font-bold md:w-full ${tab === id ? "bg-line2 text-ink" : "text-soft hover:text-ink"}`}
    >
      {label}
      <span className="font-semibold text-muted">{count}</span>
    </button>
  );

  const note = (e: Entry) => {
    if (sort === "times" && e.views.length) return `смотрел ${e.views.length}×`;
    if (lastView(e)) return formatDate(lastView(e));
    return undefined;
  };

  return (
    <div className="flex flex-col gap-8 md:flex-row md:gap-10">
      <aside className="flex w-full shrink-0 flex-col gap-1 md:w-[270px]">
        <div className="mb-2 ml-3.5 text-xs font-extrabold uppercase tracking-[1.5px] text-muted">Основные</div>
        <div className="no-scrollbar flex gap-1 overflow-x-auto md:flex-col">{BUILT_IN.map((b) => tabBtn(b.id, b.label, all.filter(b.test).length))}</div>
        <div className="mb-2 ml-3.5 mt-5 text-xs font-extrabold uppercase tracking-[1.5px] text-muted">Мои списки</div>
        <div className="no-scrollbar flex gap-1 overflow-x-auto md:flex-col">
          {lists.map((l) => tabBtn(l.id, l.name, all.filter((e) => e.lists.includes(l.id)).length))}
        </div>
        <NewList onCreated={go} />
      </aside>

      <section className="min-w-0 flex-1">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight md:text-[40px]">{title}</h1>
            <div className="mt-1.5 text-[15px] text-muted">{sub}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Seg value={kind} onChange={setKind} options={[["all", "Всё"], ["movie", "Фильмы"], ["tv", "Сериалы"]]} />
            <Seg value={sort} onChange={setSort} options={[["date", "По дате"], ["rating", "По оценке"], ["times", "Сколько раз"]]} />
            {custom && (
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Удалить список «${custom.name}»? Фильмы останутся в остальных списках.`)) {
                    actions.deleteList(custom.id);
                    go("watched");
                  }
                }}
                className="h-11 rounded-xl border border-line2 px-3.5 text-sm font-bold text-muted hover:text-ink"
              >
                Удалить список
              </button>
            )}
          </div>
        </div>
        <MediaCollection
          cards={items.map((e) => entryToCard(e, note(e)))}
          empty={all.length ? "В этом списке пока пусто" : "Здесь появятся фильмы, которые ты отметишь. Начни с поиска!"}
        />
      </section>
    </div>
  );
}

function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="flex gap-1 rounded-xl bg-surface p-1 text-sm font-bold">
      {options.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)} className={`h-9 rounded-[9px] px-3 ${value === v ? "bg-line2 text-ink" : "text-muted hover:text-ink"}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

function NewList({ onCreated }: { onCreated: (id: string) => void }) {
  const [name, setName] = useState("");
  return (
    <form
      className="mt-3 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const l = actions.createList(name);
        if (l) onCreated(l.id);
        setName("");
      }}
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="+ Новый список"
        aria-label="Название нового списка"
        className="h-11 min-w-0 flex-1 rounded-xl border border-dashed border-[#44444c] bg-transparent px-3.5 text-sm placeholder:text-accent"
      />
      {name && (
        <button type="submit" className="h-11 rounded-xl bg-accent px-3 text-sm font-bold text-accent-ink">
          Создать
        </button>
      )}
    </form>
  );
}
