import type { Metadata } from "next";
import { Suspense } from "react";
import { FriendLibraryView } from "@/components/FriendLibraryView";

export const metadata: Metadata = { title: "Друг" };

export default function FriendPage({ params }: PageProps<"/friends/[id]">) {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-14 md:py-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface" />}>
        <Friend params={params} />
      </Suspense>
    </main>
  );
}

async function Friend({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FriendLibraryView id={id} />;
}
