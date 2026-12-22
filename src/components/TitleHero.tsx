import Image from "next/image";
import type { ReactNode } from "react";
import { img } from "@/lib/media";
import { Poster } from "./Poster";

export function TitleHero({
  backdrop,
  poster,
  title,
  genres,
  meta,
  sub,
  badge,
  scores,
  children,
}: {
  backdrop: string | null;
  poster: string | null;
  title: string;
  genres: string[];
  meta: string;
  sub?: ReactNode;
  badge?: ReactNode;
  scores: { label: string; value: string }[];
  children?: ReactNode;
}) {
  const bg = img(backdrop, "w1280");
  return (
    <section className="relative overflow-hidden">
      {bg && <Image src={bg} alt="" fill priority sizes="100vw" className="object-cover" />}
      <div className="absolute inset-0 bg-[linear-gradient(0deg,#0e0e10_0%,rgba(14,14,16,.85)_45%,rgba(14,14,16,.55)_100%)]" />
      <div className="relative mx-auto flex max-w-[1440px] flex-wrap items-end gap-6 px-4 pb-8 pt-10 md:gap-11 md:px-14 md:pb-12 md:pt-16">
        <Poster path={poster} title={title} size="w500" priority className="w-32 shadow-[0_20px_60px_rgba(0,0,0,.6)] md:w-64" rounded="rounded-2xl" />
        <div className="min-w-0 flex-[1_1_480px]">
          {badge}
          <div className="flex flex-wrap gap-2 text-[13px] font-bold">
            {genres.map((g) => (
              <span key={g} className="rounded-lg bg-ink/10 px-2.5 py-1.5">
                {g}
              </span>
            ))}
          </div>
          <h1 className="mt-4 text-4xl font-extrabold leading-none tracking-tight md:text-6xl">{title}</h1>
          <div className="mt-3 text-[15px] text-soft md:text-[17px]">{meta}</div>
          {sub && <div className="mt-1.5 text-[15px] text-soft md:text-base">{sub}</div>}
          {scores.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-3">
              {scores.map((s) => (
                <div key={s.label} className="rounded-[14px] border border-[#34343b] bg-bg/70 px-4 py-2.5">
                  <div className="text-xs text-muted">{s.label}</div>
                  <div className="text-2xl font-extrabold">{s.value}</div>
                </div>
              ))}
            </div>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}
