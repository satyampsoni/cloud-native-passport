/**
 * Decorative passport identification code, styled after the two chevron rows on the
 * template. It deliberately is NOT an ICAO 9303 machine-readable zone: there are no
 * check digits, no nationality/birth/expiry fields, and line 2 carries community text,
 * so it cannot be mistaken for, or parsed as, a government-issued MRZ.
 */
export const CODE_LINE_LENGTH = 44;

/** Reduce a name to A–Z/0–9 with "<" separators, the way the design shows it. Display text keeps the original spelling. */
export function toCodeChars(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/ß/g, "SS")
    .replace(/[Ææ]/g, "AE")
    .replace(/[Øø]/g, "O")
    .replace(/[Łł]/g, "L")
    .replace(/[Đđ]/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "<")
    .replace(/^<+|<+$/g, "");
}

function pad(line: string): string {
  return line.padEnd(CODE_LINE_LENGTH, "<").slice(0, CODE_LINE_LENGTH);
}

export function decorativeCode(input: {
  type: string;
  surname: string;
  givenName: string;
  passportNumber: string;
}): [string, string] {
  const type = toCodeChars(input.type).slice(0, 1) || "P";
  const surname = toCodeChars(input.surname);
  const given = toCodeChars(input.givenName);
  // Names written only in non-Latin scripts have no A–Z form; fall back to a neutral filler.
  const name = surname || given ? `${surname}<<${given}` : "COMMUNITY<<MEMBER";
  const line1 = pad(`${type}<DEL${name}`);
  const line2 = pad(`${toCodeChars(input.passportNumber)}<CLOUD<NATIVE<<CNCG<NEW<DELHI`);
  return [line1, line2];
}
