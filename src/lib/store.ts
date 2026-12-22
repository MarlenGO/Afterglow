"use client";

import { useSyncExternalStore } from "react";
import { key, type Kind } from "./media";

/**
 * Мои отметки: оценки, просмотры, списки, серии.
 * Пока хранятся в браузере (localStorage). На следующем этапе тот же набор
 * действий будет сохранять данные в базу, чтобы видели друзья и работали уведомления.
 */

export type Status = "want" | "watching" | "watched" | "dropped";

export type View = { id: string; date: string; rating?: number; note?: string };

export type Meta = { kind: Kind; id: number; title: string; poster: string | null; year?: number; genres?: string[]; runtime?: number };

export type Entry = Meta & {
  status?: Status;
  rating?: number;
  views: View[];
  episodes?: Record<string, number[]>;
  lists: string[];
  notify?: boolean;
  updatedAt: string;
};

export type UserList = { id: string; name: string };

export type State = { v: 1; entries: Record<string, Entry>; lists: UserList[] };

const STORAGE_KEY = "afterglow:v1";
const EMPTY: State = { v: 1, entries: {}, lists: [] };

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    state = EMPTY;
  }
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) {
      try {
        state = e.newValue ? JSON.parse(e.newValue) : EMPTY;
      } catch {
        state = EMPTY;
      }
      listeners.forEach((l) => l());
    }
  });
}

function commit(next: State) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* переполнено или запрещено — данные останутся до перезагрузки */
  }
  listeners.forEach((l) => l());
}

/* ---------- Связь с синхронизацией (заполняет lib/sync.ts после входа) ---------- */

export type SyncHooks = { entry(k: string, e: Entry | null): void; list(l: UserList, deleted: boolean): void; all(): void };
let hooks: SyncHooks | null = null;

export function setSyncHooks(h: SyncHooks | null) {
  hooks = h;
}

export function getState(): State {
  load();
  return state;
}

/** Подменить состояние целиком (после слияния с облаком). В облако ничего не отправляет. */
export function replaceState(next: State) {
  commit(next);
}

function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useStore(): State {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => EMPTY,
  );
}

export function useEntry(kind: Kind, id: number): Entry | undefined {
  return useStore().entries[key(kind, id)];
}

/* ---------- Действия ---------- */

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function update(meta: Meta, fn: (e: Entry) => Entry | null) {
  const k = key(meta.kind, meta.id);
  const prev = state.entries[k];
  const base: Entry = prev
    ? { ...prev, title: meta.title, poster: meta.poster, year: meta.year ?? prev.year, genres: meta.genres ?? prev.genres, runtime: meta.runtime ?? prev.runtime }
    : { ...meta, views: [], lists: [], updatedAt: new Date().toISOString() };
  const next = fn(base);
  const entries = { ...state.entries };
  if (next && (next.status || next.rating || next.views.length || next.lists.length || next.notify || Object.keys(next.episodes ?? {}).length)) {
    entries[k] = { ...next, updatedAt: new Date().toISOString() };
  } else {
    delete entries[k];
  }
  commit({ ...state, entries });
  hooks?.entry(k, entries[k] ?? null);
}

export const actions = {
  setRating(meta: Meta, rating: number | undefined) {
    update(meta, (e) => {
      // Оценка без даты: в историю просмотров ничего не добавляем, только обновляем последний просмотр, если он есть.
      const views = [...e.views];
      if (rating && views.length) views[0] = { ...views[0], rating };
      const status: Status | undefined = rating && meta.kind === "movie" ? "watched" : e.status;
      return { ...e, rating, views, status };
    });
  },

  addView(meta: Meta, view: { date?: string; rating?: number; note?: string } = {}) {
    update(meta, (e) => {
      const v: View = { id: uid(), date: view.date || today(), rating: view.rating ?? e.rating, note: view.note?.trim() || undefined };
      const views = [v, ...e.views].sort((a, b) => b.date.localeCompare(a.date));
      return { ...e, views, rating: view.rating ?? e.rating, status: meta.kind === "movie" ? "watched" : e.status ?? "watching" };
    });
  },

  removeView(meta: Meta, viewId: string) {
    update(meta, (e) => {
      const views = e.views.filter((v) => v.id !== viewId);
      return { ...e, views, status: views.length || e.status !== "watched" ? e.status : undefined };
    });
  },

  setStatus(meta: Meta, status: Status | undefined) {
    update(meta, (e) => ({ ...e, status }));
  },

  toggleList(meta: Meta, listId: string) {
    update(meta, (e) => ({ ...e, lists: e.lists.includes(listId) ? e.lists.filter((l) => l !== listId) : [...e.lists, listId] }));
  },

  createList(name: string) {
    const list = { id: uid(), name: name.trim() };
    if (!list.name) return null;
    commit({ ...state, lists: [...state.lists, list] });
    hooks?.list(list, false);
    return list;
  },

  deleteList(listId: string) {
    const list = state.lists.find((l) => l.id === listId);
    const now = new Date().toISOString();
    const entries: Record<string, Entry> = {};
    const touched: string[] = [];
    for (const [k, e] of Object.entries(state.entries)) {
      if (e.lists.includes(listId)) {
        entries[k] = { ...e, lists: e.lists.filter((l) => l !== listId), updatedAt: now };
        touched.push(k);
      } else entries[k] = e;
    }
    commit({ ...state, entries, lists: state.lists.filter((l) => l.id !== listId) });
    if (list) hooks?.list(list, true);
    touched.forEach((k) => hooks?.entry(k, entries[k]));
  },

  toggleEpisode(meta: Meta, season: number, episode: number) {
    update(meta, (e) => {
      const eps = { ...(e.episodes ?? {}) };
      const cur = new Set(eps[season] ?? []);
      if (cur.has(episode)) cur.delete(episode);
      else cur.add(episode);
      eps[season] = [...cur].sort((a, b) => a - b);
      if (!eps[season].length) delete eps[season];
      return { ...e, episodes: eps, status: e.status ?? "watching" };
    });
  },

  setSeason(meta: Meta, season: number, episodes: number[]) {
    update(meta, (e) => {
      const eps = { ...(e.episodes ?? {}) };
      if (episodes.length) eps[season] = episodes;
      else delete eps[season];
      return { ...e, episodes: eps, status: e.status ?? "watching" };
    });
  },

  setNotify(meta: Meta, notify: boolean) {
    update(meta, (e) => ({ ...e, notify }));
  },

  exportJson() {
    return JSON.stringify(state, null, 2);
  },

  importJson(text: string) {
    const parsed = JSON.parse(text) as State;
    if (!parsed || typeof parsed !== "object" || !parsed.entries) throw new Error("Это не файл Afterglow");
    commit({ ...EMPTY, ...parsed });
    hooks?.all();
  },
};

export function watchedEpisodes(e?: Entry) {
  return Object.values(e?.episodes ?? {}).reduce((a, s) => a + s.length, 0);
}
