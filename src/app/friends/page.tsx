import type { Metadata } from "next";
import { Suspense } from "react";
import { FriendsView } from "@/components/FriendsView";

export const metadata: Metadata = { title: "Друзья" };

export default function FriendsPage() {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-14 md:py-10">
      <Suspense>
        <FriendsView />
      </Suspense>
    </main>
  );
}
