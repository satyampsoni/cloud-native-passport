/** Font faces used inside sticker SVGs. Self-hosted in /public/fonts (SIL OFL, IBM Plex). */
const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

export interface StickerFontFace {
  family: string;
  weight: number;
  url: string;
  unicodeRange: string;
}

export const STICKER_FONT_FACES: StickerFontFace[] = [
  ...[400, 500, 600, 700].flatMap((w) => [
    { family: "Passport Sans", weight: w, url: `/fonts/ibm-plex-sans-latin-${w}-normal.woff2`, unicodeRange: LATIN },
    { family: "Passport Sans", weight: w, url: `/fonts/ibm-plex-sans-latin-ext-${w}-normal.woff2`, unicodeRange: LATIN_EXT },
  ]),
  { family: "Passport Mono", weight: 500, url: "/fonts/ibm-plex-mono-latin-500-normal.woff2", unicodeRange: LATIN },
  { family: "Passport Mono", weight: 500, url: "/fonts/ibm-plex-mono-latin-ext-500-normal.woff2", unicodeRange: LATIN_EXT },
];

/** Fallbacks cover scripts IBM Plex does not (Devanagari, CJK, Arabic, …) using fonts installed on the device. */
export const FONT_STACKS = {
  sans: "'Passport Sans', 'IBM Plex Sans', 'Noto Sans', 'Noto Sans Devanagari', 'Nirmala UI', 'Kohinoor Devanagari', system-ui, sans-serif",
  mono: "'Passport Mono', 'IBM Plex Mono', ui-monospace, Menlo, Consolas, monospace",
} as const;

export function fontFaceCss(resolveUrl: (url: string) => string = (u) => u): string {
  return STICKER_FONT_FACES.map(
    (f) =>
      `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${f.weight};font-display:block;src:url(${resolveUrl(f.url)}) format('woff2');unicode-range:${f.unicodeRange};}`,
  ).join("\n");
}
