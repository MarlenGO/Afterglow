"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Главная", icon: "home" },
  { href: "/search", label: "Поиск", icon: "search" },
  { href: "/lists", label: "Списки", icon: "list" },
  { href: "/friends", label: "Друзья", icon: "users" },
  { href: "/profile", label: "Профиль", icon: "user" },
];

/** Нижнее меню на телефоне. */
export function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-[#121214]/95 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden">
      {TABS.map((t) => {
        const on = t.href === "/" ? path === "/" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={`flex flex-col items-center gap-1 text-[11px] font-bold ${on ? "text-accent" : "text-[#8e8c96]"}`}>
            <Icon name={t.icon} className="size-6" />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
