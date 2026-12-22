"use client";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const hasSupabase = Boolean(URL && KEY);

let client: SupabaseClient | null = null;

/** Один клиент на всё приложение. Сессия хранится в браузере. */
export function sb(): SupabaseClient {
  if (!client) {
    if (!URL || !KEY) throw new Error("Supabase не настроен: нет NEXT_PUBLIC_SUPABASE_URL или ключа");
    client = createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "afterglow:auth" } });
  }
  return client;
}

/* ---------- Состояние входа ---------- */

export type Profile = { id: string; username: string | null; display_name: string | null; approved?: boolean; is_admin?: boolean };
export type Auth = { status: "loading" | "out" | "in" | "off"; user: User | null; profile: Profile | null };

const SERVER: Auth = { status: "loading", user: null, profile: null };
let auth: Auth = hasSupabase ? SERVER : { status: "off", user: null, profile: null };
let started = false;
const listeners = new Set<() => void>();

function set(next: Partial<Auth>) {
  auth = { ...auth, ...next };
  listeners.forEach((l) => l());
}

async function loadProfile(userId: string) {
  const { data } = await sb().from("profiles").select("id, username, display_name, approved, is_admin").eq("id", userId).maybeSingle();
  return (data as Profile | null) ?? { id: userId, username: null, display_name: null, approved: false };
}

function start() {
  if (started || !hasSupabase || typeof window === "undefined") return;
  started = true;
  sb().auth.onAuthStateChange((event, session) => {
    const user = session?.user ?? null;
    if (!user) return set({ status: "out", user: null, profile: null });
    // Не держим колбэк: запросы к базе внутри него могут зависнуть.
    if (event === "TOKEN_REFRESHED" && auth.user?.id === user.id) return;
    set({ status: "in", user, profile: auth.user?.id === user.id ? auth.profile : null });
    setTimeout(async () => set({ profile: await loadProfile(user.id) }), 0);
  });
}

export function useAuth(): Auth {
  return useSyncExternalStore(
    (cb) => {
      start();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => auth,
    () => SERVER,
  );
}

export async function refreshProfile() {
  if (auth.user) set({ profile: await loadProfile(auth.user.id) });
}

export function currentUserId() {
  return auth.user?.id ?? null;
}
