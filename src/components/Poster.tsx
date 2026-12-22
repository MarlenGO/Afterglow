import Image from "next/image";
import { img } from "@/lib/media";

/** Постер 2:3. Если картинки нет — аккуратная заглушка с названием. */
export function Poster({
  path,
  title,
  size = "w342",
  className = "",
  rounded = "rounded-xl",
  priority = false,
}: {
  path: string | null | undefined;
  title: string;
  size?: "w92" | "w185" | "w342" | "w500";
  className?: string;
  rounded?: string;
  priority?: boolean;
}) {
  const src = img(path, size);
  return (
    <div className={`relative aspect-[2/3] overflow-hidden bg-surface2 ${rounded} ${className}`}>
      {src ? (
        <Image src={src} alt={title} fill sizes="(max-width: 768px) 33vw, 200px" className="object-cover" priority={priority} />
      ) : (
        <div className="absolute inset-0 flex items-end p-3 text-xs font-bold uppercase leading-tight text-muted">{title}</div>
      )}
    </div>
  );
}
