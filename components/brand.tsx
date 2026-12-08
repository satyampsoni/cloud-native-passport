import Image from "next/image";

// Transparent PNGs, served by next/image as right-sized AVIF/WebP with long-lived caching.
const LOCKUP = { w: 600, h: 535 };

/** CNCG New Delhi mark (hands icon). */
export function BrandMark({ size = 28, className, priority }: { size?: number; className?: string; priority?: boolean }) {
  return (
    <Image src="/brand/cncg-mark.png" alt="" width={size} height={size} className={className} priority={priority} quality={85} />
  );
}

/** Full CNCG New Delhi lockup (icon + wordmark). */
export function BrandLockup({ width = 140, className }: { width?: number; className?: string }) {
  return (
    <Image
      src="/brand/cncg-new-delhi.png"
      alt="Cloud Native Community Groups New Delhi"
      width={width}
      height={Math.round((width * LOCKUP.h) / LOCKUP.w)}
      sizes={`${width}px`}
      className={className}
      quality={85}
      priority
    />
  );
}
