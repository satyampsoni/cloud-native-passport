export type PrintMode = "full" | "variable";

export const TEXT_FIELD_KEYS = [
  "type",
  "passportNumber",
  "placeOfIssue",
  "surname",
  "givenName",
  "membership",
  "issueDay",
  "issueMonth",
  "issueYear",
  "codeLine1",
  "codeLine2",
] as const;

export type TextFieldKey = (typeof TEXT_FIELD_KEYS)[number];

export type FontFamilyKey = "sans" | "mono";
export type FontWeight = 400 | 500 | 600 | 700;
export type Align = "start" | "middle" | "end";

/** All coordinates and lengths are millimetres from the sticker's top-left corner. */
export interface TextFieldConfig {
  label: string;
  /** Anchor X in mm (left edge for start, centre for middle, right edge for end). */
  x: number;
  /** Text baseline Y in mm. */
  y: number;
  fontSizePt: number;
  /** Smallest size auto-fit may shrink to before it starts condensing glyphs. */
  minFontSizePt: number;
  fontWeight: FontWeight;
  fontFamily: FontFamilyKey;
  color: string;
  /** Available width in mm. Text wider than this is shrunk (or stretched to fit for "stretch"). */
  maxWidth: number;
  align: Align;
  transform: "none" | "uppercase";
  /** shrink: reduce font size when too long. stretch: always fill maxWidth exactly (decorative code lines). */
  fit: "shrink" | "stretch";
  visible: boolean;
  /** Print this field in variable-data mode (pre-printed rolls). */
  variableMode: boolean;
}

export interface PhotoConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  variableMode: boolean;
}

/** QR code linking to the attendee's passport (scanned by organisers at events). */
export interface QrConfig {
  x: number;
  y: number;
  /** Side of the square, quiet zone included, in mm. */
  size: number;
  /** Paint a white square behind the code (covers artwork such as the seal). */
  background: boolean;
  visible: boolean;
  variableMode: boolean;
}

/** A solid rectangle painted over the template's placeholder chevrons before the code lines (full mode only). */
export interface CodeMaskConfig {
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

export interface StickerTemplate {
  name: string;
  widthMm: number;
  heightMm: number;
  dpi: number;
  background: { src: string; pixelWidth?: number; pixelHeight?: number };
  printOffset: { xMm: number; yMm: number };
  photo: PhotoConfig;
  codeMask: CodeMaskConfig;
  qr: QrConfig;
  fields: Record<TextFieldKey, TextFieldConfig>;
}

/** Template as stored/loaded, with version metadata. */
export interface StoredTemplate extends StickerTemplate {
  id: string | null;
  version: number;
  updatedAt: string | null;
}

/** The data printed on a sticker. */
export interface StickerData {
  type: string;
  passportNumber: string;
  placeOfIssue: string;
  surname: string;
  givenName: string;
  membership: string;
  /** ISO date (YYYY-MM-DD) in IST, or null while the passport is pending. */
  issueDate: string | null;
  /** The passport's opaque QR code (24 hex characters). Previews without one show a sample code. */
  qrCode?: string | null;
}
