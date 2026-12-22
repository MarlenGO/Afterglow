import type { Metadata } from "next";
import { ProfileView } from "@/components/ProfileView";

export const metadata: Metadata = { title: "Профиль" };

export default function ProfilePage() {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-14 md:py-10">
      <ProfileView />
    </main>
  );
}
