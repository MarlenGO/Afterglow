import Image from "next/image";
import { img, vkVideoUrl } from "@/lib/media";
import type { Providers } from "@/lib/tmdb";
import { Icon } from "./Icon";

/**
 * «Где посмотреть». Главная кнопка — VK Видео: открывает поиск по названию.
 * На телефоне ссылка vkvideo.ru открывается в приложении VK Видео, если оно установлено.
 */
export function WatchCard({ title, originalTitle, year, providers, trailerKey }: { title: string; originalTitle?: string; year?: number; providers?: Providers; trailerKey?: string }) {
  const all = [...(providers?.flatrate ?? []), ...(providers?.free ?? []), ...(providers?.ads ?? []), ...(providers?.rent ?? []), ...(providers?.buy ?? [])];
  const unique = all.filter((p, i) => all.findIndex((x) => x.provider_id === p.provider_id) === i).slice(0, 8);

  return (
    <section className="rounded-[22px] border border-line bg-surface p-5 md:p-6">
      <h2 className="mb-4 text-lg font-extrabold">Где посмотреть</h2>
      <a
        href={vkVideoUrl(title, year)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-[52px] items-center justify-center gap-2.5 rounded-[14px] bg-vk text-[15px] font-extrabold text-white transition hover:brightness-110"
      >
        <VkLogo />
        Искать в VK Видео
      </a>
      {originalTitle && (
        <a href={vkVideoUrl(originalTitle, year)} target="_blank" rel="noopener noreferrer" className="mt-2 block text-center text-sm font-semibold text-muted hover:text-ink">
          или по оригинальному названию «{originalTitle}»
        </a>
      )}
      {trailerKey && (
        <a
          href={`https://www.youtube.com/watch?v=${trailerKey}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex h-12 items-center justify-center gap-2 rounded-[14px] border border-line2 text-[15px] font-bold hover:border-muted"
        >
          <Icon name="play" className="size-4" />
          Трейлер
        </a>
      )}
      {unique.length > 0 && (
        <>
          <div className="mb-2.5 mt-5 text-sm text-muted">Официально доступен:</div>
          <div className="flex flex-wrap gap-2">
            {unique.map((p) => (
              <a
                key={p.provider_id}
                href={providers?.link}
                target="_blank"
                rel="noopener noreferrer"
                title={p.provider_name}
                className="flex items-center gap-2 rounded-xl bg-surface2 py-1.5 pl-1.5 pr-3 text-sm font-bold"
              >
                <span className="relative size-7 overflow-hidden rounded-lg">
                  <Image src={img(p.logo_path, "w92")!} alt="" fill sizes="28px" />
                </span>
                {p.provider_name}
              </a>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function VkLogo() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#fff" />
      <path
        fill="#0077ff"
        d="M12.8 17.2c-5 0-7.9-3.4-8-9.2h2.5c.1 4.2 2 6 3.4 6.4V8h2.4v3.6c1.4-.2 2.9-1.8 3.4-3.6h2.3c-.4 2.2-2 3.8-3.2 4.5 1.2.6 3 2 3.7 4.7h-2.6c-.6-1.8-2-3.2-3.6-3.3v3.3h-.3z"
      />
    </svg>
  );
}
