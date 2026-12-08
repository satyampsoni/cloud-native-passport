import { METRICS, METRIC_RANGES } from "./font-metrics.generated";
import type { FontFamilyKey, FontWeight } from "./types";

export const PT_TO_MM = 25.4 / 72;

const tables = new Map<string, Map<number, number>>();
function table(key: string): Map<number, number> {
  let t = tables.get(key);
  if (t) return t;
  t = new Map();
  const widths = (METRICS[key] ?? "").split(",");
  let i = 0;
  for (const [a, b] of METRIC_RANGES) {
    for (let cp = a; cp <= b; cp++, i++) {
      if (widths[i]) t.set(cp, parseInt(widths[i], 36) / 1000);
    }
  }
  tables.set(key, t);
  return t;
}

const COMBINING = /\p{M}/u;
const WIDE =
  /[\u{1100}-\u{115F}\u{2E80}-\u{A4CF}\u{AC00}-\u{D7A3}\u{F900}-\u{FAFF}\u{FE30}-\u{FE4F}\u{FF00}-\u{FF60}\u{FFE0}-\u{FFE6}\u{20000}-\u{3FFFD}]|\p{Extended_Pictographic}/u;

/** Advance width of one code point, in em. Falls back to script-based estimates for fonts we don't ship. */
function charWidthEm(ch: string, cp: number, family: FontFamilyKey, weight: FontWeight): number {
  if (COMBINING.test(ch) || cp === 0x200d || cp === 0x200c || (cp >= 0xfe00 && cp <= 0xfe0f)) return 0;
  if (WIDE.test(ch)) return 1;
  if (family === "mono") return 0.6;
  const w = table(`sans-${weight}`).get(cp);
  if (w !== undefined) return w;
  // Indic, Arabic, Cyrillic, Greek etc. rendered by fallback fonts: a conservative average.
  return 0.68;
}

/** Estimated rendered width in mm of `text` at `fontSizePt`. */
export function measureTextMm(
  text: string,
  fontSizePt: number,
  family: FontFamilyKey,
  weight: FontWeight,
): number {
  let em = 0;
  for (const ch of text) em += charWidthEm(ch, ch.codePointAt(0)!, family, weight);
  return em * fontSizePt * PT_TO_MM;
}

export interface FittedText {
  fontSizePt: number;
  /** When set, the text must be drawn with SVG textLength to exactly this width (mm). */
  textLength?: number;
  estimatedWidth: number;
}

/**
 * Auto-fit: keep the configured size when the text fits, otherwise shrink down to
 * minFontSizePt, and as a last resort condense glyphs so the text never overflows.
 * A 3% safety margin absorbs differences between the metrics and the actual renderer.
 */
export function fitText(
  text: string,
  opts: {
    fontSizePt: number;
    minFontSizePt: number;
    maxWidth: number;
    family: FontFamilyKey;
    weight: FontWeight;
    fit: "shrink" | "stretch";
  },
): FittedText {
  const width = measureTextMm(text, opts.fontSizePt, opts.family, opts.weight) * 1.03;
  if (opts.fit === "stretch") {
    return { fontSizePt: opts.fontSizePt, textLength: opts.maxWidth, estimatedWidth: opts.maxWidth };
  }
  if (width <= opts.maxWidth || width === 0) {
    return { fontSizePt: opts.fontSizePt, estimatedWidth: width };
  }
  const scaled = (opts.fontSizePt * opts.maxWidth) / width;
  const size = Math.max(opts.minFontSizePt, Math.floor(scaled * 100) / 100);
  const newWidth = (width * size) / opts.fontSizePt;
  if (newWidth <= opts.maxWidth) return { fontSizePt: size, estimatedWidth: newWidth };
  return { fontSizePt: size, textLength: opts.maxWidth, estimatedWidth: opts.maxWidth };
}
