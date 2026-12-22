"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { entryToCard } from "@/lib/entryCards";
import { key } from "@/lib/media";
import { displayName, friendLibrary } from "@/lib/social";
import { useStore, type Entry } from "@/lib/store";
import { sb, useAuth, type Profile } from "@/lib/supabase";
import { Avatar } from "./FriendsView";
import { MediaCollection } from "./MediaCollection";

type Tab = "rated" | "best" | "watching" | "want" | "both";

/** Библиотека друга: его оценки, шедевры, что смотрит и хочет. Плюс совпадение вкусов. */
export function FriendLibraryView({ id }: { id: string }) {
  const { status } = useAuth();
  const mine = useStore().entries;
  const [profile, setProfile] = useState<Profile | null>();
  const [entries, setEntries] = useState<Entry[]>();
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("rated");

  useEffect(() => {
    if (status !== "in") return;
    sb()
      .from("profiles")
      .select("id, username, display_name")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => setProfile((data as Profile | null) ?? null));
    friendLibrary(id)
      .then((r) => setEntries(r.entries))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [id, status]);

  const both = useMemo(() => (entries ?? []).filter((e) => e.rating && mine[key(e.kind, e.id)]?.rating), [entries, mine]);
  const match = useMemo(() => {
    if (both.length < 3) return null;
    const diff = both.reduce((s, e) => s + Math.abs((e.rating ?? 0) - (mine[key(e.kind, e.id)]?.rating ?? 0)), 0) / both.length;
    return Math.round(100 - (diff / 9) * 100);
  }, [both, mine]);

  if (status === "out" || status === "off")
    return (
      <p className="text-muted">
        <Link href={`/login?next=/friends/${id}`} className="font-bold text-accent">
          Войди
        </Link>
        , чтобы смотреть оценки друзей.
      </p>
    );
  if (error) return <p className="rounded-xl bg-[#3a1d1d] px-4 py-3 text-sm text-[#ffb4b4]">{error}</p>;
  if (!entries || profile === undefined) return <div className="h-64 animate-pulse rounded-3xl bg-surface" />;
  if (!profile) return <p className="text-muted">Такого человека нет.</p>;

  const lists: Record<Tab, { label: string; items: Entry[]; note?: (e: Entry) => string | undefined }> = {
    rated: { label: "Оценки", items: entries.filter((e) => e.rating).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)) },
    best: { label: "Шедевры", items: entries.filter((e) => (e.rating ?? 0) >= 9) },
    watching: { label: "Смотрит", items: entries.filter((e) => e.status === "watching") },
    want: { label: "Хочет посмотреть", items: entries.filter((e) => e.status === "want") },
    both: {
      label: "Смотрели оба",
      items: both,
      note: (e) => `у друга ${e.rating} · у меня ${mine[key(e.kind, e.id)]?.rating}`,
    },
  };
  const cur = lists[tab];

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-wrap items-center gap-5">
        <Avatar p={profile} size="size-20 text-3xl" />
        <div className="min-w-[200px] flex-1">
          <h1 className="text-3xl font-extrabold tracking-tight md:text-[40px]">{displayName(profile)}</h1>
          {profile.username && <div className="text-muted">@{profile.username}</div>}
        </div>
        <div className="flex gap-3">
          <Stat v={entries.filter((e) => e.views.length || e.status === "watched").length} l="просмотрено" />
          <Stat v={entries.filter((e) => e.rating).length} l="оценок" />
          {match !== null && <Stat v={`${match}%`} l="совпадение вкусов" accent />}
        </div>
      </section>

      <div>
        <div className="no-scrollbar mb-6 flex gap-1 overflow-x-auto rounded-xl bg-surface p-1 text-sm font-bold md:w-fit">
          {(Object.keys(lists) as Tab[]).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`h-10 shrink-0 rounded-[9px] px-3.5 ${tab === t ? "bg-line2 text-ink" : "text-muted hover:text-ink"}`}>
              {lists[t].label} <span className="text-muted">{lists[t].items.length}</span>
            </button>
          ))}
        </div>
        <MediaCollection
          cards={cur.items.map((e) => ({ ...entryToCard(e, cur.note?.(e) ?? (e.rating ? `оценка друга ${e.rating}` : undefined)) }))}
          empty="Здесь пусто"
        />
      </div>
    </div>
  );
}

function Stat({ v, l, accent }: { v: string | number; l: string; accent?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3">
      <div className={`text-2xl font-extrabold ${accent ? "text-accent" : ""}`}>{v}</div>
      <div className="text-xs text-muted">{l}</div>
    </div>
  );
}
