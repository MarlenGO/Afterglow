"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { refreshProfile, sb, useAuth } from "@/lib/supabase";
import { stopSync } from "@/lib/sync";
import { emailToLogin } from "@/lib/login";
import { Icon } from "./Icon";

/**
 * Сайт закрытый: без входа — на страницу входа, без одобрения — экран ожидания.
 * Настоящая защита данных — в правилах базы (supabase/access.sql); здесь только интерфейс.
 */
export function AccessGate({ children }: { children: ReactNode }) {
  const { status, profile, user } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const open = path === "/login";

  useEffect(() => {
    if (status === "out" && !open) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [status, open, path, router]);

  // Пока ждёт одобрения — раз в 20 секунд проверяем, не дали ли доступ.
  const waiting = status === "in" && profile && !profile.approved;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(refreshProfile, 20_000);
    return () => clearInterval(t);
  }, [waiting]);

  if (status === "off" || open) return children;
  if (status === "loading" || status === "out" || (status === "in" && !profile)) return <div className="mx-auto mt-10 h-64 max-w-[1440px] animate-pulse rounded-3xl bg-surface md:mx-14" />;

  if (waiting)
    return (
      <main className="grid min-h-[70vh] place-items-center px-4 py-10">
        <div className="w-full max-w-[460px] rounded-[28px] border border-line bg-raised p-8 text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-accent-dim text-accent">
            <Icon name="bell" className="size-8" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold">Ждём доступ</h1>
          <p className="mt-2 leading-relaxed text-soft">
            Ты вошёл как <b className="text-ink">@{profile?.username || emailToLogin(user?.email)}</b>. Afterglow — закрытый сайт: владелец должен одобрить аккаунт. Как только это случится, страница откроется сама.
          </p>
          <button type="button" onClick={() => refreshProfile()} className="mt-6 h-12 w-full rounded-[14px] bg-accent font-extrabold text-accent-ink hover:bg-accent-hover">
            Проверить ещё раз
          </button>
          <button
            type="button"
            onClick={async () => {
              await stopSync({ clear: false });
              await sb().auth.signOut();
            }}
            className="mt-3 text-sm font-bold text-muted hover:text-ink"
          >
            Выйти
          </button>
        </div>
      </main>
    );

  return children;
}
