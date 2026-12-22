"use client";

import { useSyncExternalStore } from "react";
import { getState, replaceState, setSyncHooks, type Entry, type State, type UserList } from "./store";
import { sb } from "./supabase";

/**
 * Синхронизация отметок с аккаунтом.
 * Локальная копия в браузере остаётся: сайт работает и без сети, а изменения уходят в облако.
 * При конфликте побеждает более свежая отметка (по updatedAt).
 */

const OWNER_KEY = "afterglow:owner";

type Status = "off" | "syncing" | "ok" | "error";
let status: Status = "off";
let lastError = "";
const listeners = new Set<() => void>();
const setStatus = (s: Status, err = "") => {
  status = s;
  lastError = err;
  listeners.forEach((l) => l());
};

export function useSyncStatus() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => status,
    () => "off" as Status,
  );
}
export const syncError = () => lastError;

type EntryRow = { kind: "movie" | "tv"; tmdb_id: number; data: Entry; deleted: boolean; updated_at: string };
type ListRow = { id: string; name: string; deleted: boolean };

let uid: string | null = null;
const pending = new Map<string, Entry | null>();
let timer: ReturnType<typeof setTimeout> | undefined;

function row(k: string, e: Entry | null) {
  const [kind, id] = k.split(":");
  return {
    user_id: uid,
    kind,
    tmdb_id: Number(id),
    rating: e?.rating ?? null,
    status: e?.status ?? null,
    notify: Boolean(e?.notify),
    data: e ?? {},
    deleted: !e,
    updated_at: e?.updatedAt ?? new Date().toISOString(),
  };
}

async function flush() {
  if (!uid || pending.size === 0) return;
  const rows = [...pending].map(([k, e]) => row(k, e));
  pending.clear();
  setStatus("syncing");
  const { error } = await sb().from("entries").upsert(rows, { onConflict: "user_id,kind,tmdb_id" });
  if (error) {
    // Вернём в очередь, попробуем при следующем изменении или возврате на вкладку.
    rows.forEach((r) => pending.has(`${r.kind}:${r.tmdb_id}`) || pending.set(`${r.kind}:${r.tmdb_id}`, r.deleted ? null : (r.data as Entry)));
    return setStatus("error", error.message);
  }
  setStatus("ok");
}

function queue(k: string, e: Entry | null) {
  pending.set(k, e);
  clearTimeout(timer);
  timer = setTimeout(flush, 700); // серии часто отмечают подряд — отправляем пачкой
}

async function pushList(l: UserList, deleted: boolean) {
  if (!uid) return;
  const { error } = await sb().from("lists").upsert({ user_id: uid, id: l.id, name: l.name, deleted }, { onConflict: "user_id,id" });
  if (error) setStatus("error", error.message);
}

/** Скачать своё из облака и слить с тем, что в браузере. */
async function pull(first: boolean) {
  if (!uid) return;
  setStatus("syncing");
  const [er, lr] = await Promise.all([
    sb().from("entries").select("kind, tmdb_id, data, deleted, updated_at").eq("user_id", uid),
    sb().from("lists").select("id, name, deleted").eq("user_id", uid),
  ]);
  if (er.error || lr.error) return setStatus("error", (er.error ?? lr.error)!.message);

  const owner = localStorage.getItem(OWNER_KEY);
  // Если в браузере лежат данные другого аккаунта — не смешиваем их.
  const local: State = first && owner && owner !== uid ? { v: 1, entries: {}, lists: [] } : getState();

  const remote = new Map((er.data as EntryRow[]).map((r) => [`${r.kind}:${r.tmdb_id}`, r]));
  const entries: Record<string, Entry> = {};
  const toPush: [string, Entry][] = [];

  for (const [k, r] of remote) {
    const mine = local.entries[k];
    const remoteTime = r.data?.updatedAt ?? r.updated_at;
    if (mine && mine.updatedAt > remoteTime) {
      entries[k] = mine;
      toPush.push([k, mine]);
    } else if (!r.deleted) entries[k] = r.data;
  }
  for (const [k, e] of Object.entries(local.entries)) {
    if (!remote.has(k)) {
      entries[k] = e;
      toPush.push([k, e]);
    }
  }

  const remoteLists = lr.data as ListRow[];
  const deadLists = new Set(remoteLists.filter((l) => l.deleted).map((l) => l.id));
  const lists: UserList[] = remoteLists.filter((l) => !l.deleted).map(({ id, name }) => ({ id, name }));
  const newLists = local.lists.filter((l) => !lists.some((x) => x.id === l.id) && !deadLists.has(l.id));
  lists.push(...newLists);

  replaceState({ v: 1, entries, lists });
  localStorage.setItem(OWNER_KEY, uid);

  toPush.forEach(([k, e]) => pending.set(k, e));
  await Promise.all([flush(), ...newLists.map((l) => pushList(l, false))]);
  if (status === "syncing") setStatus("ok");
}

let lastPull = 0;
const onFocus = () => {
  if (document.visibilityState === "visible" && Date.now() - lastPull > 30_000) {
    lastPull = Date.now();
    pull(false);
  }
};

export async function startSync(userId: string) {
  if (uid === userId) return;
  uid = userId;
  setSyncHooks({
    entry: queue,
    list: pushList,
    all: () => {
      Object.entries(getState().entries).forEach(([k, e]) => pending.set(k, e));
      getState().lists.forEach((l) => pushList(l, false));
      flush();
    },
  });
  document.addEventListener("visibilitychange", onFocus);
  lastPull = Date.now();
  await pull(true);
}

/** При выходе: дописываем очередь и очищаем браузер — данные остаются в аккаунте. */
export async function stopSync({ clear }: { clear: boolean }) {
  await flush();
  setSyncHooks(null);
  document.removeEventListener("visibilitychange", onFocus);
  uid = null;
  pending.clear();
  setStatus("off");
  if (clear) {
    localStorage.removeItem(OWNER_KEY);
    replaceState({ v: 1, entries: {}, lists: [] });
  }
}
