import {
  TEXT_FIELD_KEYS,
  type Align,
  type FontWeight,
  type StickerTemplate,
  type TextFieldConfig,
} from "./types";

const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) return fallback;
  return Math.round(Math.min(max, Math.max(min, n)) * 1000) / 1000;
};
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const colour = (v: unknown, fallback: string) =>
  typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : fallback;
const str = (v: unknown, fallback: string, max = 200) =>
  typeof v === "string" && v.length <= max ? v : fallback;
const WEIGHTS: FontWeight[] = [400, 500, 600, 700];
const ALIGNS: Align[] = ["start", "middle", "end"];

type AnyRecord = Record<string, unknown>;
const rec = (v: unknown): AnyRecord => (v && typeof v === "object" ? (v as AnyRecord) : {});

/**
 * Coerces untrusted JSON (from the config file, the database or the editor) into a
 * well-formed template. Unknown keys are dropped, numbers are clamped to the sticker.
 */
export function normaliseTemplate(input: unknown): StickerTemplate {
  const t = rec(input);
  const widthMm = num(t.widthMm, 10, 300, 75);
  const heightMm = num(t.heightMm, 10, 300, 45);
  const bg = rec(t.background);
  const photo = rec(t.photo);
  const mask = rec(t.codeMask);
  const qr = rec(t.qr);
  const off = rec(t.printOffset);
  const fieldsIn = rec(t.fields);

  const fields = {} as Record<(typeof TEXT_FIELD_KEYS)[number], TextFieldConfig>;
  for (const key of TEXT_FIELD_KEYS) {
    const f = rec(fieldsIn[key]);
    const fontSizePt = num(f.fontSizePt, 2, 40, 6);
    fields[key] = {
      label: str(f.label, key, 60),
      x: num(f.x, -widthMm, widthMm * 2, 0),
      y: num(f.y, -heightMm, heightMm * 2, 0),
      fontSizePt,
      minFontSizePt: Math.min(fontSizePt, num(f.minFontSizePt, 2, 40, Math.min(4, fontSizePt))),
      fontWeight: WEIGHTS.includes(f.fontWeight as FontWeight) ? (f.fontWeight as FontWeight) : 600,
      fontFamily: f.fontFamily === "mono" ? "mono" : "sans",
      color: colour(f.color, "#18213F"),
      maxWidth: num(f.maxWidth, 1, widthMm, 20),
      align: ALIGNS.includes(f.align as Align) ? (f.align as Align) : "start",
      transform: f.transform === "uppercase" ? "uppercase" : "none",
      fit: f.fit === "stretch" ? "stretch" : "shrink",
      visible: bool(f.visible, true),
      variableMode: bool(f.variableMode, true),
    };
  }

  return {
    name: str(t.name, "Sticker template", 120),
    widthMm,
    heightMm,
    dpi: num(t.dpi, 72, 1200, 300),
    background: {
      src: str(bg.src, "/templates/cloud-native-passport.png", 20_000_000),
      pixelWidth: bg.pixelWidth === undefined ? undefined : num(bg.pixelWidth, 1, 20000, 0),
      pixelHeight: bg.pixelHeight === undefined ? undefined : num(bg.pixelHeight, 1, 20000, 0),
    },
    printOffset: { xMm: num(off.xMm, -10, 10, 0), yMm: num(off.yMm, -10, 10, 0) },
    photo: {
      x: num(photo.x, -widthMm, widthMm, 4),
      y: num(photo.y, -heightMm, heightMm, 8),
      width: num(photo.width, 1, widthMm, 17),
      height: num(photo.height, 1, heightMm, 22),
      visible: bool(photo.visible, true),
      variableMode: bool(photo.variableMode, true),
    },
    codeMask: {
      enabled: bool(mask.enabled, true),
      x: num(mask.x, -widthMm, widthMm, 0),
      y: num(mask.y, -heightMm, heightMm, 37),
      width: num(mask.width, 0, widthMm * 2, widthMm),
      height: num(mask.height, 0, heightMm * 2, 5),
      color: colour(mask.color, "#FFFFFF"),
    },
    qr: {
      x: num(qr.x, -widthMm, widthMm, 56.2),
      y: num(qr.y, -heightMm, heightMm, 11.6),
      size: num(qr.size, 5, Math.min(widthMm, heightMm), 13.2),
      background: bool(qr.background, true),
      visible: bool(qr.visible, true),
      variableMode: bool(qr.variableMode, true),
    },
    fields,
  };
}
