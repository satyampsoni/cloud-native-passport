import { DEFAULT_TEMPLATE } from "./default-template";

/**
 * Screen previews don't need the 300 dpi print artwork (about 1.5 MB). The shipped background has a
 * light WebP copy (about 1200 px wide) next to it; printing and PDF export always use the original.
 * Backgrounds uploaded later have no copy and are used as they are.
 */
const PREVIEWS: Record<string, string> = {
  [DEFAULT_TEMPLATE.background.src]: DEFAULT_TEMPLATE.background.src.replace(/\.png$/, ".preview.webp"),
};

export function previewBackground(src: string): string {
  return PREVIEWS[src] ?? src;
}

/** Starts downloading a background before the preview is on screen, so it appears instantly. */
export function warmBackground(src: string): void {
  if (typeof window === "undefined") return;
  const img = new Image();
  img.decoding = "async";
  img.src = previewBackground(src);
}
