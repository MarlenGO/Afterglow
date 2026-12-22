"use client";

import Link from "next/link";
import { useMemo, useRef } from "react";
import { formatDate, href } from "@/lib/media";
import { actions, useStore, watchedEpisodes } from "@/lib/store";
import { sb, useAuth } from "@/lib/supabase";
import { stopSync, syncError, useSyncStatus } from "@/lib/sync";
import { Icon } from "./Icon";
import { NameForm } from "./NameForm";
import { emailToLogin } from "@/lib/login";
import { Poster } from "./Poster";

export function ProfileView() {
  const { entries } = useStore();
  const auth = useAuth();
  const sync = useSyncStatus();
  const all = useMemo(() => Object.values(entries), [entries]);
  const file = useRef<HTMLInputElement>(null);

  const movies = all.filter((e) => e.kind === "movie" && (e.views.length || e.status === "watched"));
  const shows = all.filter((e) => e.kind === "tv" && (watchedEpisodes(e) || e.status === "watched"));
  const views = all.flatMap((e) => e.views.map((v) => ({ e, v }))).sort((a, b) => b.v.date.localeCompare(a.v.date));
  const rewatches = all.reduce((n, e) => n + Math.max(0, e.views.length - 1), 0);
  const minutes = all.reduce((n, e) => n + (e.kind === "movie" ? e.views.length * (e.runtime ?? 0) : watchedEpisodes(e) * (e.runtime ?? 45)), 0);
  const rated = all.filter((e) => e.rating);
  const avg = rated.length ? rated.reduce((n, e) => n + (e.rating ?? 0), 0) / rated.length : 0;
  const dist = Array.from({ length: 10 }, (_, i) => rated.filter((e) => e.rating === i + 1).length);
  const maxDist = Math.max(1, ...dist);
  const genres = Object.entries(
    all.filter((e) => e.views.length || watchedEpisodes(e)).flatMap((e) => e.genres ?? []).reduce<Record<string, number>>((m, g) => ({ ...m, [g]: (m[g] ?? 0) + 1 }), {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const maxGenre = Math.max(1, ...genres.map((g) => g[1]));

  const download = () => {
    const blob = new Blob([actions.exportJson()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `afterglow-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const card = "rounded-[22px] border border-line bg-surface p-5 md:p-6";

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-wrap items-center gap-5">
        <div className="grid size-20 place-items-center rounded-full bg-accent-dim text-accent md:size-24">
          <Icon name="user" className="size-10" />
        </div>
        <div className="min-w-[220px] flex-1">
          <h1 className="text-3xl font-extrabold tracking-tight md:text-[40px]">{auth.profile?.display_name || "Мой профиль"}</h1>
          <div className="mt-1 text-[15px] text-muted">
            {auth.status === "in" ? (
              <>
                {auth.profile?.username && `@${auth.profile.username} · `}
                {sync === "error" ? <span className="text-[#ffb4b4]">ошибка синхронизации: {syncError()}</span> : sync === "syncing" ? "синхронизирую…" : "всё сохранено в аккаунте"}
              </>
            ) : (
              "Данные хранятся только в этом браузере — войди, чтобы не потерять их"
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={download} className="inline-flex h-11 items-center gap-2 rounded-xl border border-line2 bg-surface px-4 text-sm font-bold hover:border-muted">
            <Icon name="download" className="size-4" /> Скачать копию
          </button>
          <button type="button" onClick={() => file.current?.click()} className="inline-flex h-11 items-center gap-2 rounded-xl border border-line2 bg-surface px-4 text-sm font-bold hover:border-muted">
            <Icon name="share" className="size-4" /> Загрузить копию
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                if (confirm("Заменить текущие данные данными из файла?")) actions.importJson(await f.text());
              } catch (err) {
                alert(err instanceof Error ? err.message : "Не получилось прочитать файл");
              }
              e.target.value = "";
            }}
          />
        </div>
      </section>

      {auth.status === "out" && (
        <section className={`${card} flex flex-wrap items-center gap-4 border-accent`}>
          <div className="min-w-[220px] flex-1">
            <div className="text-lg font-extrabold">Войди, чтобы отметки были и на телефоне, и на компьютере</div>
            <div className="mt-1 text-sm text-muted">Всё, что уже отмечено здесь, перенесётся в аккаунт. Пароль не нужен — код придёт на почту.</div>
          </div>
          <Link href="/login" className="inline-flex h-12 items-center rounded-[14px] bg-accent px-6 font-extrabold text-accent-ink hover:bg-accent-hover">
            Войти
          </Link>
        </section>
      )}

      {auth.status === "in" && (
        <section className={card}>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-extrabold">Аккаунт</h2>
            <span className="text-sm text-muted">логин @{auth.profile?.username || emailToLogin(auth.user?.email)}</span>
          </div>
          {auth.profile ? <NameForm key={auth.profile.id + auth.profile.username} profile={auth.profile} /> : <div className="h-11 animate-pulse rounded-xl bg-bg" />}
          {auth.profile?.is_admin && (
            <Link href="/admin" className="mr-5 mt-4 inline-block text-sm font-bold text-accent hover:text-accent-hover">
              Админка: кто ждёт доступа →
            </Link>
          )}
          <button
            type="button"
            onClick={async () => {
              if (!confirm("Выйти из аккаунта? Отметки останутся в аккаунте, а из этого браузера будут убраны.")) return;
              await stopSync({ clear: true });
              await sb().auth.signOut();
            }}
            className="mt-4 text-sm font-bold text-muted hover:text-ink"
          >
            Выйти из аккаунта
          </button>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5 md:gap-4">
        {[
          [movies.length, "фильмов", false],
          [shows.length, "сериалов", false],
          [`${Math.round(minutes / 60)} ч`, "у экрана", false],
          [avg ? avg.toFixed(1) : "—", "средняя оценка", true],
          [rewatches, "пересмотров", true],
        ].map(([v, l, a]) => (
          <div key={String(l)} className={card}>
            <div className={`text-3xl font-extrabold md:text-[34px] ${a ? "text-accent" : ""}`}>{v}</div>
            <div className="mt-0.5 text-sm text-muted">{l}</div>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap gap-6 md:gap-8">
        <section className={`${card} min-w-0 flex-[999_1_560px]`}>
          <h2 className="mb-2 text-xl font-extrabold md:text-2xl">Дневник</h2>
          {views.length === 0 && <p className="py-6 text-muted">Отметь первый просмотр на странице фильма — он появится здесь.</p>}
          {views.slice(0, 30).map(({ e, v }) => (
            <Link key={v.id} href={href(e.kind, e.id)} className="flex items-center gap-4 border-t border-line py-3.5">
              <div className="w-14 shrink-0 text-center">
                <div className="text-2xl font-extrabold leading-none">{v.date.slice(8, 10).replace(/^0/, "")}</div>
                <div className="mt-1 text-xs uppercase text-muted">{formatDate(v.date).split(" ").slice(1).join(" ")}</div>
              </div>
              <Poster path={e.poster} title={e.title} size="w92" className="w-12 shrink-0" rounded="rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-extrabold">{e.title}</div>
                <div className="truncate text-sm text-muted">{v.note ? `«${v.note}»` : e.year}</div>
              </div>
              {e.views.length > 1 && e.views[e.views.length - 1].id !== v.id && (
                <span className="hidden rounded-full border border-accent px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-accent sm:inline">Пересмотр</span>
              )}
              <div className="w-8 text-right text-lg font-extrabold text-accent">{v.rating ?? ""}</div>
            </Link>
          ))}
        </section>

        <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
          <section className={card}>
            <h2 className="mb-4 text-lg font-extrabold">Как я оцениваю</h2>
            <div className="flex h-32 items-end gap-2">
              {dist.map((c, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <div className={`w-full rounded-t-md ${i >= 8 ? "bg-accent" : "bg-[#44444c]"}`} style={{ height: `${Math.max(3, (c / maxDist) * 100)}%` }} title={`${c} шт.`} />
                  <div className="text-xs text-muted">{i + 1}</div>
                </div>
              ))}
            </div>
          </section>
          {genres.length > 0 && (
            <section className={card}>
              <h2 className="mb-3.5 text-lg font-extrabold">Любимые жанры</h2>
              {genres.map(([g, n]) => (
                <div key={g} className="mb-3">
                  <div className="flex justify-between text-sm font-bold">
                    <span>{g}</span>
                    <span className="text-muted">{n}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-line2">
                    <div className="h-1.5 rounded-full bg-accent" style={{ width: `${(n / maxGenre) * 100}%` }} />
                  </div>
                </div>
              ))}
            </section>
          )}
          <section className={card}>
            <h2 className="mb-2 text-lg font-extrabold">Уведомления</h2>
            <p className="text-sm leading-relaxed text-muted">
              Подписки на {all.filter((e) => e.notify).length} сериал(ов) сохранены. Сообщения о новых сезонах в WhatsApp и Telegram включатся на следующем этапе.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
