"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/supabase";
import { Icon } from "./Icon";

const NAV = [
  { href: "/", label: "Главная" },
  { href: "/search", label: "Фильмы и сериалы" },
  { href: "/lists", label: "Мои списки" },
  { href: "/friends", label: "Друзья" },
];

export function Header() {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const auth = useAuth();
  const initial = (auth.profile?.display_name || auth.profile?.username || "").charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-8 px-4 md:px-14">
        <Link href="/" className="text-2xl font-extrabold tracking-tight text-ink">
          Afterglow<span className="text-accent">.</span>
        </Link>
        <nav className="hidden gap-7 text-[15px] font-semibold md:flex">
          {[...NAV, ...(auth.profile?.is_admin ? [{ href: "/admin", label: "Админка" }] : [])].map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`border-b-2 py-1.5 ${active(n.href) ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex-1" />
        <form action="/search" className="hidden h-11 w-[320px] items-center gap-2.5 rounded-xl border border-line2 bg-surface px-3.5 md:flex">
          <Icon name="search" className="size-[18px] text-muted" />
          <input
            name="q"
            placeholder="Фильм, сериал, актёр"
            aria-label="Поиск"
            className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
          />
        </form>
        {auth.status === "out" ? (
          <Link href="/login" className="flex h-11 items-center rounded-xl bg-accent px-4 text-[15px] font-extrabold text-accent-ink hover:bg-accent-hover">
            Войти
          </Link>
        ) : (
          <Link
            href="/profile"
            aria-label="Мой профиль"
            className={`grid size-11 place-items-center rounded-full bg-accent-dim text-lg font-extrabold text-accent ${path.startsWith("/profile") ? "ring-2 ring-accent" : ""}`}
          >
            {initial || <Icon name="user" className="size-5" />}
          </Link>
        )}
      </div>
    </header>
  );
}
