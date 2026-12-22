import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Afterglow",
    short_name: "Afterglow",
    description: "Мои фильмы и сериалы: оценки, пересмотры, списки и новые сезоны.",
    lang: "ru",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0e0e10",
    theme_color: "#0e0e10",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Долгое нажатие на иконку на Android
    shortcuts: [
      { name: "Поиск", url: "/search", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Мои списки", url: "/lists", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Друзья", url: "/friends", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
