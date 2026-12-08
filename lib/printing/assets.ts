"use client";
import { fontFaceCss, STICKER_FONT_FACES } from "@/lib/sticker/fonts";

const cache = new Map<string, Promise<string>>();

/** Fetches a same-origin (or CORS-enabled) resource and returns it as a data: URI. */
export function toDataUrl(url: string): Promise<string> {
  if (url.startsWith("data:")) return Promise.resolve(url);
  let p = cache.get(url);
  if (!p) {
    p = fetch(url, { credentials: "same-origin" })
      .then((r) => {
        if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
        return r.blob();
      })
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          }),
      );
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

let fontCss: Promise<string> | null = null;

/** @font-face rules with embedded fonts, so SVGs rasterised via <img> render with the right typeface. */
export function embeddedFontCss(): Promise<string> {
  fontCss ??= Promise.all(STICKER_FONT_FACES.map((f) => toDataUrl(f.url).then((d) => [f.url, d] as const))).then(
    (pairs) => {
      const map = new Map(pairs);
      return fontFaceCss((u) => map.get(u) ?? u);
    },
  );
  return fontCss;
}
