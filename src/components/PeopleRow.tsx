import Image from "next/image";
import Link from "next/link";
import { img } from "@/lib/media";

export type PersonChip = { id: number; name: string; profile_path: string | null; sub?: string };

/** Лента людей с фото; клик ведёт на карточку актёра со всеми его фильмами. */
export function PeopleRow({ people }: { people: PersonChip[] }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(120px,1fr))] md:px-0">
      {people.map((p) => {
        const src = img(p.profile_path, "w185");
        return (
          <Link key={p.id} href={`/person/${p.id}`} className="group w-[104px] shrink-0 text-center md:w-auto">
            <div className="relative mx-auto size-[88px] overflow-hidden rounded-full bg-surface2 md:size-24">
              {src ? (
                <Image src={src} alt={p.name} fill sizes="96px" className="object-cover transition group-hover:scale-105" />
              ) : (
                <div className="grid size-full place-items-center text-2xl font-extrabold text-accent">{initials(p.name)}</div>
              )}
            </div>
            <div className="mt-2 text-sm font-bold leading-tight">{p.name}</div>
            {p.sub && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{p.sub}</div>}
          </Link>
        );
      })}
    </div>
  );
}

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
}
