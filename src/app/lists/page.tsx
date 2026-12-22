import type { Metadata } from "next";
import { Suspense } from "react";
import { ListsView } from "@/components/ListsView";

export const metadata: Metadata = { title: "Мои списки" };

export default function ListsPage() {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-14 md:py-10">
      <Suspense>
        <ListsView />
      </Suspense>
    </main>
  );
}
