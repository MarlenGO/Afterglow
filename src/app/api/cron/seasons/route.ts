import { NextResponse } from "next/server";
import { adminClient, pushReady, sendToUser, type PushMessage } from "@/lib/pushServer";
import { getTvFresh, type TvDetails } from "@/lib/tmdb";

export const maxDuration = 60;

/**
 * Раз в день (Vercel Cron, см. vercel.json) проверяет сериалы, на которые подписаны,
 * и шлёт push: «анонсирован N сезон» и «вышел N сезон».
 * Первый проход по сериалу только запоминает текущее состояние — без уведомления.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = adminClient();
  if (!admin || !pushReady()) return NextResponse.json({ error: "push не настроен" }, { status: 500 });

  const { data: subs, error: sErr } = await admin.from("push_subs").select("user_id");
  if (sErr) return NextResponse.json({ error: sErr.message }, { status: 500 });
  const users = [...new Set((subs ?? []).map((s) => s.user_id as string))];
  if (!users.length) return NextResponse.json({ users: 0, sent: 0 });

  const { data: entries } = await admin
    .from("entries")
    .select("user_id, tmdb_id, data")
    .eq("kind", "tv")
    .eq("notify", true)
    .eq("deleted", false)
    .in("user_id", users);
  const { data: seenRows } = await admin.from("season_seen").select("user_id, tmdb_id, announced, aired").in("user_id", users);
  const seen = new Map((seenRows ?? []).map((r) => [`${r.user_id}:${r.tmdb_id}`, r as { announced: number; aired: number }]));

  const today = new Date().toISOString().slice(0, 10);
  const shows = new Map<number, TvDetails | null>();
  for (const id of new Set((entries ?? []).map((e) => e.tmdb_id as number))) {
    try {
      shows.set(id, await getTvFresh(id));
    } catch {
      shows.set(id, null);
    }
  }

  const upserts: { user_id: string; tmdb_id: number; announced: number; aired: number }[] = [];
  const outbox = new Map<string, PushMessage[]>();

  for (const e of entries ?? []) {
    const tv = shows.get(e.tmdb_id);
    if (!tv) continue;
    const real = (tv.seasons ?? []).filter((s) => s.season_number > 0);
    const announced = Math.max(0, ...real.map((s) => s.season_number));
    const aired = Math.max(0, ...real.filter((s) => s.air_date && s.air_date <= today).map((s) => s.season_number));
    const prev = seen.get(`${e.user_id}:${e.tmdb_id}`);
    const row = { user_id: e.user_id as string, tmdb_id: e.tmdb_id as number, announced, aired };
    if (prev && prev.announced === announced && prev.aired === aired) continue;
    upserts.push(row);
    if (!prev) continue; // первый раз — только запоминаем

    const title = tv.name || (e.data as { title?: string })?.title || "Сериал";
    const icon = tv.poster_path ? `https://image.tmdb.org/t/p/w185${tv.poster_path}` : undefined;
    const url = `/tv/${tv.id}`;
    let msg: PushMessage | null = null;
    if (aired > prev.aired) {
      msg = { title: `Вышел ${aired} сезон`, body: `«${title}» — можно смотреть`, url, icon, tag: `tv-${tv.id}` };
    } else if (announced > prev.announced) {
      const date = real.find((s) => s.season_number === announced)?.air_date;
      const when = date ? ` · премьера ${new Date(date).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}` : "";
      msg = { title: `Анонсирован ${announced} сезон`, body: `«${title}»${when}`, url, icon, tag: `tv-${tv.id}` };
    }
    if (msg) outbox.set(row.user_id, [...(outbox.get(row.user_id) ?? []), msg]);
  }

  if (upserts.length) await admin.from("season_seen").upsert(upserts);

  let sent = 0;
  for (const [userId, msgs] of outbox) {
    for (const m of msgs) sent += await sendToUser(admin, userId, m);
  }
  return NextResponse.json({ users: users.length, shows: shows.size, updated: upserts.length, sent });
}
