"use client";

import type { Entry, UserList } from "./store";
import { currentUserId, sb, type Profile } from "./supabase";

/* Друзья: заявки, профили, отметки друзей. Доступ проверяет база (правила RLS в supabase/schema.sql). */

export type Friendship = { requester: string; addressee: string; status: "pending" | "accepted"; created_at: string };
export type FriendLink = { profile: Profile; status: "accepted" | "incoming" | "outgoing"; since: string };
export type FriendEntry = Entry & { userId: string };

export const displayName = (p: Pick<Profile, "username" | "display_name"> | null | undefined) => p?.display_name || (p?.username ? `@${p.username}` : "Без имени");

function me() {
  const id = currentUserId();
  if (!id) throw new Error("Нужно войти в аккаунт");
  return id;
}

export async function updateProfile(patch: { username?: string | null; display_name?: string | null }) {
  const { error } = await sb().from("profiles").update(patch).eq("id", me());
  if (error) {
    if (error.code === "23505") throw new Error("Это имя уже занято");
    if (error.code === "23514") throw new Error("Имя: 3–24 символа, только латиница, цифры и _");
    throw new Error(error.message);
  }
}

export async function findByUsername(username: string) {
  const { data, error } = await sb().from("profiles").select("id, username, display_name").eq("username", username.trim().replace(/^@/, "").toLowerCase()).maybeSingle();
  if (error) throw new Error(error.message);
  return data as Profile | null;
}

export async function getFriends(): Promise<FriendLink[]> {
  const uid = me();
  const { data, error } = await sb().from("friendships").select("requester, addressee, status, created_at");
  if (error) throw new Error(error.message);
  const rows = data as Friendship[];
  const other = (r: Friendship) => (r.requester === uid ? r.addressee : r.requester);
  const ids = [...new Set(rows.map(other))];
  if (!ids.length) return [];
  const { data: profiles } = await sb().from("profiles").select("id, username, display_name").in("id", ids);
  const byId = new Map((profiles as Profile[] | null)?.map((p) => [p.id, p]));
  const links = new Map<string, FriendLink>();
  for (const r of rows) {
    const id = other(r);
    const status = r.status === "accepted" ? "accepted" : r.requester === uid ? "outgoing" : "incoming";
    const prev = links.get(id);
    // Если заявки встречные — считаем, что дружба принята с нашей стороны (см. sendRequest).
    if (!prev || status === "accepted") links.set(id, { profile: byId.get(id) ?? { id, username: null, display_name: null }, status, since: r.created_at });
  }
  return [...links.values()];
}

/** Отправить заявку. Если этот человек уже звал меня — просто принимаем. */
export async function sendRequest(to: Profile) {
  const uid = me();
  if (to.id === uid) throw new Error("Это ты сам 🙂");
  const { data: incoming } = await sb().from("friendships").select("status").eq("requester", to.id).eq("addressee", uid).maybeSingle();
  if (incoming) return accept(to.id);
  const { error } = await sb().from("friendships").insert({ requester: uid, addressee: to.id });
  if (error && error.code !== "23505") throw new Error(error.message);
}

export async function accept(fromId: string) {
  const { error } = await sb().from("friendships").update({ status: "accepted" }).eq("requester", fromId).eq("addressee", me());
  if (error) throw new Error(error.message);
}

export async function removeFriend(otherId: string) {
  const uid = me();
  const { error } = await sb().from("friendships").delete().or(`and(requester.eq.${uid},addressee.eq.${otherId}),and(requester.eq.${otherId},addressee.eq.${uid})`);
  if (error) throw new Error(error.message);
}

type Row = { user_id: string; data: Entry };

/** Последние оценки и просмотры друзей. */
export async function friendsFeed(ids: string[], limit = 60): Promise<FriendEntry[]> {
  if (!ids.length) return [];
  const { data, error } = await sb()
    .from("entries")
    .select("user_id, data")
    .in("user_id", ids)
    .eq("deleted", false)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data as Row[]).map((r) => ({ ...r.data, userId: r.user_id }));
}

/** Все отметки и списки одного друга (база отдаст, только если вы друзья). */
export async function friendLibrary(userId: string) {
  const [e, l] = await Promise.all([
    sb().from("entries").select("user_id, data").eq("user_id", userId).eq("deleted", false),
    sb().from("lists").select("id, name").eq("user_id", userId).eq("deleted", false),
  ]);
  if (e.error) throw new Error(e.error.message);
  return { entries: (e.data as Row[]).map((r) => r.data), lists: (l.data ?? []) as UserList[] };
}
