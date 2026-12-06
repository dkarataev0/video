import Image from "next/image";

/** Объёмный 3D-эмодзи (Microsoft Fluent Emoji 3D, MIT) из /public/emoji */
export function Emoji({
  name, size = 32, className, alt = "", priority,
}: { name: string; size?: number; className?: string; alt?: string; priority?: boolean }) {
  return (
    <Image
      src={`/emoji/${name}.webp`}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      className={className}
      draggable={false}
      unoptimized
      priority={priority}
      loading={priority ? undefined : "lazy"}
    />
  );
}
