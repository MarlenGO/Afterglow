import type { Metadata } from "next";
import { AdminView } from "@/components/AdminView";

export const metadata: Metadata = { title: "Админка" };

export default function AdminPage() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 py-6 md:px-14 md:py-10">
      <AdminView />
    </main>
  );
}
