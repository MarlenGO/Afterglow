"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatDate, href, key } from "@/lib/media";
import { accept, displayName, findByUsername, friendsFeed, getFriends, removeFriend, sendRequest, type FriendEntry, type FriendLink } from "@/lib/social";
import { sb, useAuth, type Profile } from "@/lib/supabase";
import { Icon, Star } from "./Icon";
import { NameForm } from "./NameForm";
import { Poster } from "./Poster";

const card = "rounded-[22px] border border-line bg-surface p-5 md:p-6";
const btn = "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold";

export function FriendsView() {
  const { status, profile, user } = useAuth();
  const addId = useSearchParams().get("add");

  if (status === "loading") return <div className="h-64 animate-pulse rounded-3xl bg-surface" />;
  if (status === "off" || status === "out" || !user)
    return (
      <div className={`${card} mx-auto max-w-xl text-center`}>
        <Icon name="user" className="mx-auto size-10 text-accent" />
        <h1 className="mt-3 text-2xl font-extrabold">Друзья</h1>
        <p className="mt-2 text-soft">Войди в аккаунт — тогда можно звать друзей, смотреть их оценки и сравнивать вкусы.</p>
        <Link href={`/login?next=${encodeURIComponent(addId ? `/friends?add=${addId}` : "/friends")}`} className={`${btn} mt-5 h-12 bg-accent px-6 text-base text-accent-ink`}>
          Войти
        </Link>
      </div>
    );

  return <Signed me={user.id} profile={profile} addId={addId} />;
}

function Signed({ me, profile, addId }: { me: string; profile: Profile | null; addId: string | null }) {
  const router = useRouter();
  const [links, setLinks] = useState<FriendLink[]>();
  const [feed, setFeed] = useState<FriendEntry[]>([]);
  const [error, setError] = useState("");
  const [nick, setNick] = useState("");
  const [invite, setInvite] = useState<Profile | null>();

  const load = useCallback(async () => {
    try {
      const l = await getFriends();
      setLinks(l);
      setFeed(await friendsFeed(l.filter((x) => x.status === "accepted").map((x) => x.profile.id)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- загрузка данных при открытии
    load();
  }, [load]);

  useEffect(() => {
    if (!addId || addId === me) return;
    sb()
      .from("profiles")
      .select("id, username, display_name")
      .eq("id", addId)
      .maybeSingle()
      .then(({ data }) => setInvite((data as Profile | null) ?? null));
  }, [addId, me]);

  const act = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const link = typeof window !== "undefined" ? `${location.origin}/friends?add=${me}` : "";
  const shareText = `Давай дружить в Afterglow — там мои оценки фильмов и сериалов: ${link}`;
  const friends = links?.filter((l) => l.status === "accepted") ?? [];
  const incoming = links?.filter((l) => l.status === "incoming") ?? [];
  const outgoing = links?.filter((l) => l.status === "outgoing") ?? [];
  const names = new Map(friends.map((f) => [f.profile.id, displayName(f.profile)]));
  const invited = invite && links?.find((l) => l.profile.id === invite.id);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-extrabold tracking-tight md:text-[40px]">Друзья</h1>
      {error && <p className="rounded-xl bg-[#3a1d1d] px-4 py-3 text-sm text-[#ffb4b4]">{error}</p>}

      {invite && invited?.status !== "accepted" && (
        <section className={`${card} border-accent`}>
          <div className="text-lg font-extrabold">{displayName(invite)} зовёт тебя в друзья</div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => act(async () => (await sendRequest(invite), router.replace("/friends")))}
              className={`${btn} bg-accent text-accent-ink`}
            >
              Добавить в друзья
            </button>
            <button type="button" onClick={() => router.replace("/friends")} className={`${btn} border border-line2`}>
              Не сейчас
            </button>
          </div>
        </section>
      )}

      {!profile?.display_name && !profile?.username && (
        <section className={card}>
          <h2 className="mb-1 text-lg font-extrabold">Как тебя показывать друзьям?</h2>
          <p className="mb-4 text-sm text-muted">Друзья увидят это имя рядом с твоими оценками.</p>
          <NameForm profile={profile} />
        </section>
      )}

      <div className="flex flex-wrap gap-6 md:gap-8">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          {incoming.length > 0 && (
            <section className={card}>
              <h2 className="mb-3 text-lg font-extrabold">Хотят дружить · {incoming.length}</h2>
              {incoming.map((l) => (
                <div key={l.profile.id} className="flex items-center gap-3 border-t border-line py-3">
                  <Avatar p={l.profile} />
                  <span className="min-w-0 flex-1 truncate font-bold">{displayName(l.profile)}</span>
                  <button type="button" onClick={() => act(() => accept(l.profile.id))} className={`${btn} bg-accent text-accent-ink`}>
                    Принять
                  </button>
                  <button type="button" onClick={() => act(() => removeFriend(l.profile.id))} className={`${btn} border border-line2 text-muted`}>
                    Отклонить
                  </button>
                </div>
              ))}
            </section>
          )}

          <section>
            <h2 className="mb-3 text-xl font-extrabold md:text-2xl">Что смотрят друзья</h2>
            {links === undefined ? (
              <div className="h-40 animate-pulse rounded-2xl bg-surface" />
            ) : feed.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line2 p-8 text-center text-muted">
                {friends.length ? "Друзья пока ничего не отметили" : "Позови друзей — здесь появятся их оценки и просмотры"}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {feed.map((e) => (
                  <Link key={e.userId + key(e.kind, e.id)} href={href(e.kind, e.id)} className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-2.5 hover:border-line2">
                    <Poster path={e.poster} title={e.title} size="w92" className="w-11 shrink-0" rounded="rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px]">
                        <b>{names.get(e.userId)}</b> <span className="text-muted">{verb(e)}</span> <b>{e.title}</b>
                      </div>
                      <div className="text-xs text-muted">
                        {[e.year, e.kind === "tv" ? "сериал" : null, formatDate(e.updatedAt.slice(0, 10))].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    {e.rating ? (
                      <span className="flex items-center gap-1 text-lg font-extrabold text-accent">
                        <Star className="size-4" />
                        {e.rating}
                      </span>
                    ) : null}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
          <section className={card}>
            <h2 className="mb-3 text-lg font-extrabold">Позвать друга</h2>
            <p className="mb-3 text-sm text-muted">Отправь ссылку — друг войдёт и сразу увидит заявку.</p>
            <div className="grid grid-cols-2 gap-2">
              <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#1f8f4e] text-white`}>
                WhatsApp
              </a>
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Давай дружить в Afterglow")}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${btn} bg-[#2a8bd0] text-white`}
              >
                Telegram
              </a>
              <button type="button" onClick={() => navigator.clipboard.writeText(link)} className={`${btn} col-span-2 border border-line2`}>
                <Icon name="share" className="size-4" /> Скопировать ссылку
              </button>
            </div>
            <form
              className="mt-4 flex gap-2 border-t border-line pt-4"
              onSubmit={(e) => {
                e.preventDefault();
                act(async () => {
                  const p = await findByUsername(nick);
                  if (!p) throw new Error(`Не нашёл @${nick.replace(/^@/, "")}`);
                  await sendRequest(p);
                  setNick("");
                });
              }}
            >
              <input
                value={nick}
                onChange={(e) => setNick(e.target.value)}
                placeholder="Логин друга"
                aria-label="Логин друга"
                className="h-10 min-w-0 flex-1 rounded-xl border border-line2 bg-bg px-3 text-sm placeholder:text-muted"
              />
              <button type="submit" disabled={!nick.trim()} className={`${btn} bg-line2`}>
                Добавить
              </button>
            </form>
          </section>

          <section className={card}>
            <h2 className="mb-2 text-lg font-extrabold">Мои друзья · {friends.length}</h2>
            {friends.length === 0 && <p className="text-sm text-muted">Пока никого.</p>}
            {friends.map((l) => (
              <div key={l.profile.id} className="flex items-center gap-3 border-t border-line py-3">
                <Link href={`/friends/${l.profile.id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-accent">
                  <Avatar p={l.profile} />
                  <span className="min-w-0 flex-1 truncate font-bold">{displayName(l.profile)}</span>
                </Link>
                <button
                  type="button"
                  aria-label="Удалить из друзей"
                  onClick={() => confirm(`Удалить ${displayName(l.profile)} из друзей?`) && act(() => removeFriend(l.profile.id))}
                  className="text-muted hover:text-ink"
                >
                  <Icon name="x" className="size-4" />
                </button>
              </div>
            ))}
            {outgoing.length > 0 && (
              <>
                <div className="mt-3 text-sm text-muted">Ждут ответа:</div>
                {outgoing.map((l) => (
                  <div key={l.profile.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{displayName(l.profile)}</span>
                    <button type="button" onClick={() => act(() => removeFriend(l.profile.id))} className="font-bold text-muted hover:text-ink">
                      Отменить
                    </button>
                  </div>
                ))}
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

export function Avatar({ p, size = "size-10" }: { p: Profile; size?: string }) {
  const n = displayName(p).replace(/^@/, "");
  return <span className={`grid ${size} shrink-0 place-items-center rounded-full bg-accent-dim font-extrabold text-accent`}>{n.charAt(0).toUpperCase()}</span>;
}

function verb(e: FriendEntry) {
  if (e.rating) return "оценил(а)";
  if (e.status === "watching") return "смотрит";
  if (e.status === "want") return "хочет посмотреть";
  if (e.status === "dropped") return "бросил(а)";
  return "посмотрел(а)";
}
