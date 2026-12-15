import Image from "next/image";

/** 9:16 thumbnail that fills its (relative, aspect-[9/16]) parent. Lazy by default. */
export function ShortThumb({
  src,
  alt,
  sizes,
  eager = false,
}: {
  src: string;
  alt: string;
  sizes: string;
  eager?: boolean;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      className="object-cover"
      // Local sample SVGs (development only) skip the optimizer.
      unoptimized={src.startsWith("/")}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
    />
  );
}
