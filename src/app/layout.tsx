import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { Suspense } from "react";
import { AccessGate } from "@/components/AccessGate";
import { AuthSync } from "@/components/AuthSync";
import { Header } from "@/components/Header";
import { TabBar } from "@/components/TabBar";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: { default: "Afterglow", template: "%s · Afterglow" },
  description: "Мои фильмы и сериалы: оценки, пересмотры, списки и новые сезоны.",
  applicationName: "Afterglow",
  appleWebApp: { capable: true, title: "Afterglow", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0e0e10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${manrope.variable} antialiased`}>
      <body className="min-h-dvh font-sans">
        <Suspense fallback={<div className="h-[72px] border-b border-line" />}>
          <Header />
        </Suspense>
        <div className="pb-24 md:pb-0">
          <Suspense>
            <AccessGate>{children}</AccessGate>
          </Suspense>
        </div>
        <Suspense>
          <TabBar />
        </Suspense>
        <AuthSync />
      </body>
    </html>
  );
}
