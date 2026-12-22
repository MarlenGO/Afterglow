type Video = { key: string; site: string; type: string; iso_639_1: string };

/** Русский трейлер, если есть, иначе любой трейлер с YouTube. */
export function pickTrailer(videos?: Video[]) {
  const yt = (videos ?? []).filter((v) => v.site === "YouTube");
  const score = (v: Video) => (v.type === "Trailer" ? 2 : v.type === "Teaser" ? 1 : 0) + (v.iso_639_1 === "ru" ? 3 : 0);
  return yt.sort((a, b) => score(b) - score(a))[0]?.key;
}
