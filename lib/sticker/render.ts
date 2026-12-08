import { splitIsoDate } from "@/lib/dates";
import { decorativeCode } from "./code";
import { FONT_STACKS } from "./fonts";
import { fitText, PT_TO_MM } from "./measure";
import { PASSPORT_NUMBER_RE, passportQrText, qrPath } from "./qr";
import {
  TEXT_FIELD_KEYS,
  type PrintMode,
  type StickerData,
  type StickerTemplate,
  type TextFieldConfig,
  type TextFieldKey,
} from "./types";

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Strip characters that are illegal in XML 1.0 (control chars except tab/newline).
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
}

const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

/** Uppercase for display while preserving spelling: skip when casing would change the letters (e.g. ß → SS). */
export function displayCase(value: string, transform: TextFieldConfig["transform"]): string {
  const clean = value.normalize("NFC").replace(/\s+/g, " ").trim();
  if (transform !== "uppercase") return clean;
  const upper = clean.toUpperCase();
  return [...upper].length === [...clean].length ? upper : clean;
}

/** Resolves the string printed in each dynamic field. */
export function fieldValues(data: StickerData): Record<TextFieldKey, string> {
  const date = splitIsoDate(data.issueDate);
  const [code1, code2] = decorativeCode(data);
  return {
    type: data.type,
    passportNumber: data.passportNumber,
    placeOfIssue: data.placeOfIssue,
    surname: data.surname,
    givenName: data.givenName,
    membership: data.membership,
    issueDay: date?.[0] ?? "",
    issueMonth: date?.[1] ?? "",
    issueYear: date?.[2] ?? "",
    codeLine1: code1,
    codeLine2: code2,
  };
}

export interface RenderOptions {
  mode: PrintMode;
  /** URL or data: URI of the background PNG. Defaults to template.background.src. */
  backgroundHref?: string;
  /** URL or data: URI of the attendee photo; omitted/null renders the template's empty photo frame. */
  photoHref?: string | null;
  /** Apply template.printOffset (true for printing, false for on-screen preview). */
  applyPrintOffset?: boolean;
  /** Extra offset in mm, e.g. for calibration. */
  extraOffset?: { xMm: number; yMm: number };
  /** Unique prefix for ids inside the SVG (needed when several SVGs share a document). */
  idPrefix?: string;
  /** Inline CSS (e.g. @font-face with data: URIs) for standalone rasterisation. */
  embeddedCss?: string;
  /** Size attributes on the root element. Defaults to physical mm. */
  width?: string;
  height?: string;
  /** Draw a hairline border at the sticker edge (calibration prints). */
  calibration?: boolean;
  /** Paint white behind everything in variable mode (screen preview). */
  paperBackground?: boolean;
}

function renderField(cfg: TextFieldConfig, value: string): string {
  const text = displayCase(value, cfg.transform);
  if (!text) return "";
  const fit = fitText(text, {
    fontSizePt: cfg.fontSizePt,
    minFontSizePt: cfg.minFontSizePt,
    maxWidth: cfg.maxWidth,
    family: cfg.fontFamily,
    weight: cfg.fontWeight,
    fit: cfg.fit,
  });
  const attrs = [
    `x="${n(cfg.x)}"`,
    `y="${n(cfg.y)}"`,
    `font-family="${escapeXml(FONT_STACKS[cfg.fontFamily])}"`,
    `font-size="${n(fit.fontSizePt * PT_TO_MM)}"`,
    `font-weight="${cfg.fontWeight}"`,
    `fill="${escapeXml(cfg.color)}"`,
    `text-anchor="${cfg.align}"`,
  ];
  if (fit.textLength !== undefined) {
    attrs.push(`textLength="${n(fit.textLength)}"`, `lengthAdjust="${cfg.fit === "stretch" ? "spacing" : "spacingAndGlyphs"}"`);
  }
  return `<text ${attrs.join(" ")}>${escapeXml(text)}</text>`;
}

/**
 * Renders a sticker as a standalone SVG document in millimetre units (viewBox = sticker size).
 * The same output is used for on-screen preview, browser printing and PDF rasterisation,
 * so all three are positioned identically.
 */
export function renderStickerSvg(template: StickerTemplate, data: StickerData, options: RenderOptions): string {
  const { widthMm: W, heightMm: H } = template;
  const id = (options.idPrefix ?? "s").replace(/[^a-zA-Z0-9_-]/g, "");
  const full = options.mode === "full";
  const dx = (options.applyPrintOffset ? template.printOffset.xMm : 0) + (options.extraOffset?.xMm ?? 0);
  const dy = (options.applyPrintOffset ? template.printOffset.yMm : 0) + (options.extraOffset?.yMm ?? 0);
  const values = fieldValues(data);
  const parts: string[] = [];

  if (options.embeddedCss) parts.push(`<defs><style>${options.embeddedCss}</style></defs>`);
  if (!full && options.paperBackground) parts.push(`<rect width="${n(W)}" height="${n(H)}" fill="#FFFFFF"/>`);

  parts.push(`<g transform="translate(${n(dx)} ${n(dy)})">`);
  if (full) {
    const href = escapeXml(options.backgroundHref ?? template.background.src);
    parts.push(`<image href="${href}" x="0" y="0" width="${n(W)}" height="${n(H)}" preserveAspectRatio="none"/>`);
  }

  const photo = template.photo;
  if (options.photoHref && photo.visible && (full || photo.variableMode)) {
    parts.push(
      `<clipPath id="${id}-photo"><rect x="${n(photo.x)}" y="${n(photo.y)}" width="${n(photo.width)}" height="${n(photo.height)}"/></clipPath>`,
      `<image href="${escapeXml(options.photoHref)}" x="${n(photo.x)}" y="${n(photo.y)}" width="${n(photo.width)}" height="${n(photo.height)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}-photo)"/>`,
    );
  }

  const mask = template.codeMask;
  if (full && mask.enabled) {
    parts.push(`<rect x="${n(mask.x)}" y="${n(mask.y)}" width="${n(mask.width)}" height="${n(mask.height)}" fill="${escapeXml(mask.color)}"/>`);
  }

  const qr = template.qr;
  if (qr.visible && (full || qr.variableMode)) {
    const pad = (v: number) => n(v);
    // White backing only matters when we print the artwork ourselves; printers don't print white.
    if (qr.background && full) parts.push(`<rect x="${pad(qr.x)}" y="${pad(qr.y)}" width="${pad(qr.size)}" height="${pad(qr.size)}" fill="#FFFFFF"/>`);
    if (PASSPORT_NUMBER_RE.test(data.passportNumber)) {
      const { d } = qrPath(passportQrText(data.passportNumber), qr.size);
      parts.push(`<path transform="translate(${pad(qr.x)} ${pad(qr.y)})" d="${d}" fill="#0B1F3A" shape-rendering="crispEdges"/>`);
    } else {
      // No number yet (registration preview): a neutral placeholder of the same size.
      const m = qr.size * 0.12;
      parts.push(
        `<rect x="${pad(qr.x + m)}" y="${pad(qr.y + m)}" width="${pad(qr.size - 2 * m)}" height="${pad(qr.size - 2 * m)}" fill="none" stroke="#B8C4D6" stroke-width="0.25" stroke-dasharray="0.8 0.6"/>`,
        `<text x="${pad(qr.x + qr.size / 2)}" y="${pad(qr.y + qr.size / 2 + 0.9)}" text-anchor="middle" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="2.4" font-weight="600" fill="#8A99AE">QR</text>`,
      );
    }
  }

  for (const key of TEXT_FIELD_KEYS) {
    const cfg = template.fields[key];
    if (!cfg.visible || (!full && !cfg.variableMode)) continue;
    parts.push(renderField(cfg, values[key]));
  }
  parts.push("</g>");

  if (options.calibration) {
    parts.push(calibrationMarks(W, H));
  }

  const width = options.width ?? `${n(W)}mm`;
  const height = options.height ?? `${n(H)}mm`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(W)} ${n(H)}" width="${width}" height="${height}" text-rendering="geometricPrecision">${parts.join("")}</svg>`;
}

/** Edge border, centre cross and 5 mm ticks: printed at zero offset so drift is measurable. */
function calibrationMarks(W: number, H: number): string {
  const s = 'stroke="#000" stroke-width="0.15" fill="none"';
  const ticks: string[] = [];
  for (let x = 5; x < W; x += 5) ticks.push(`M${x} 0.3V${x % 10 === 0 ? 2.3 : 1.3}M${x} ${H - 0.3}V${H - (x % 10 === 0 ? 2.3 : 1.3)}`);
  for (let y = 5; y < H; y += 5) ticks.push(`M0.3 ${y}H${y % 10 === 0 ? 2.3 : 1.3}M${W - 0.3} ${y}H${W - (y % 10 === 0 ? 2.3 : 1.3)}`);
  return [
    `<rect x="0.3" y="0.3" width="${n(W - 0.6)}" height="${n(H - 0.6)}" ${s}/>`,
    `<path d="M${W / 2 - 3} ${H / 2}H${W / 2 + 3}M${W / 2} ${H / 2 - 3}V${H / 2 + 3}" ${s}/>`,
    `<path d="${ticks.join("")}" ${s}/>`,
  ].join("");
}

export const SAMPLE_STICKERS: Record<string, { label: string; data: StickerData }> = {
  standard: {
    label: "Standard",
    data: {
      type: "P",
      passportNumber: "DELK8S000142",
      placeOfIssue: "New Delhi",
      surname: "Soni",
      givenName: "Satyam",
      membership: "Community Member",
      issueDate: "2026-12-08",
    },
  },
  long: {
    label: "Long name",
    data: {
      type: "P",
      passportNumber: "DELK8S000143",
      placeOfIssue: "New Delhi",
      surname: "Venkataraghavan-Subramaniam Ramachandran",
      givenName: "Lakshminarayanan Srinivasa Raghavendra",
      membership: "Community Member",
      issueDate: "2026-12-08",
    },
  },
  unicode: {
    label: "Unicode",
    data: {
      type: "P",
      passportNumber: "DELK8S000144",
      placeOfIssue: "New Delhi",
      surname: "Ångström-Müller",
      givenName: "अर्जुन Zoë",
      membership: "Community Member",
      issueDate: "2026-12-08",
    },
  },
  pending: {
    label: "Not yet issued",
    data: {
      type: "P",
      passportNumber: "DELK8S000145",
      placeOfIssue: "New Delhi",
      surname: "",
      givenName: "Arjav",
      membership: "Community Member",
      issueDate: null,
    },
  },
};
