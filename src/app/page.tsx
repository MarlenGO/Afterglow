import { Suspense } from "react";
import { HomePersonal } from "@/components/HomePersonal";
import { KeyMissing } from "@/components/KeyMissing";
import { MediaCollection } from "@/components/MediaCollection";
import { toCards } from "@/lib/cards";
import { getTrending, hasTmdbKey } from "@/lib/tmdb";

export default function Home() {
  return (
    <main>
      <HomePersonal />
      <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-4 pb-16 md:px-14">
        <Suspense fallback={<RowSkeleton />}>
          <Trending />
        </Suspense>
      </div>
    </main>
  );
}

async function Trending() {
  if (!hasTmdbKey()) return <KeyMissing />;
  const [movies, tv] = await Promise.all([getTrending("movie"), getTrending("tv")]);
  const [mc, tc] = await Promise.all([toCards(movies?.results ?? [], "movie"), toCards(tv?.results ?? [], "tv")]);
  const fresh = (c: { year?: number }) => !c.year || c.year >= 2000;
  return (
    <>
      <section>
        <h2 className="mb-5 text-2xl font-extrabold">Популярные фильмы недели</h2>
        <MediaCollection cards={mc.filter(fresh).slice(0, 12)} toolbar={false} />
      </section>
      <section>
        <h2 className="mb-5 text-2xl font-extrabold">Популярные сериалы недели</h2>
        <MediaCollection cards={tc.filter(fresh).slice(0, 12)} toolbar={false} />
      </section>
    </>
  );
}

function RowSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-4 md:grid-cols-6">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-surface" />
      ))}
    </div>
  );
}
