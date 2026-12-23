import "server-only";
import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { VAPID_PUBLIC_KEY } from "./pushKey";

export type PushMessage = { title: string; body: string; url?: string; icon?: string; tag?: string };

export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

let configured = false;
export function pushReady() {
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!priv) return false;
  if (!configured) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://afterglow-sigma-ochre.vercel.app", VAPID_PUBLIC_KEY, priv);
    configured = true;
  }
  return true;
}

type Admin = NonNullable<ReturnType<typeof adminClient>>;

/** Отправляет сообщение на все устройства пользователя; мёртвые подписки удаляет. */
export async function sendToUser(admin: Admin, userId: string, msg: PushMessage) {
  const { data } = await admin.from("push_subs").select("endpoint, sub").eq("user_id", userId);
  let sent = 0;
  for (const row of data ?? []) {
    try {
      await webpush.sendNotification(row.sub as webpush.PushSubscription, JSON.stringify(msg), { TTL: 60 * 60 * 24 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_subs").delete().eq("endpoint", row.endpoint);
      else console.error("push", code, (e as Error).message);
    }
  }
  return sent;
}
