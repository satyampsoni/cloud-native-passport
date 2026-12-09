import { describe, expect, it } from "vitest";
import raw from "@/config/sticker-template.json";
import { CODE_LINE_LENGTH, decorativeCode, toCodeChars } from "@/lib/sticker/code";
import { DEFAULT_TEMPLATE } from "@/lib/sticker/default-template";
import { fitText, measureTextMm, PT_TO_MM } from "@/lib/sticker/measure";
import { displayCase, escapeXml, renderStickerSvg, SAMPLE_STICKERS } from "@/lib/sticker/render";
import { TEXT_FIELD_KEYS, type StickerData } from "@/lib/sticker/types";
import { normaliseTemplate } from "@/lib/sticker/validate";

const base: StickerData = SAMPLE_STICKERS.standard.data;
const render = (data: Partial<StickerData> = {}, opts: Partial<Parameters<typeof renderStickerSvg>[2]> = {}) =>
  renderStickerSvg(DEFAULT_TEMPLATE, { ...base, ...data }, { mode: "full", ...opts });

/** Extracts the <text> element whose content is exactly `content`. */
function textEl(svg: string, content: string) {
  const m = [...svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].find((x) => x[2] === content);
  if (!m) return null;
  const attr = (n: string) => new RegExp(`${n}="([^"]*)"`).exec(m[1])?.[1];
  return { size: Number(attr("font-size")), textLength: attr("textLength"), x: Number(attr("x")), y: Number(attr("y")) };
}

describe("template configuration", () => {
  it("defines every dynamic field in millimetres", () => {
    expect(DEFAULT_TEMPLATE.widthMm).toBe(75);
    expect(DEFAULT_TEMPLATE.heightMm).toBe(45);
    expect(DEFAULT_TEMPLATE.widthMm / DEFAULT_TEMPLATE.heightMm).toBeCloseTo(5 / 3, 5);
    for (const key of TEXT_FIELD_KEYS) {
      expect(Object.keys((raw as { fields: Record<string, unknown> }).fields)).toContain(key);
      const f = DEFAULT_TEMPLATE.fields[key];
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x).toBeLessThanOrEqual(75);
      expect(f.y).toBeGreaterThan(0);
      expect(f.y).toBeLessThanOrEqual(45);
    }
  });

  it("normalises untrusted template JSON", () => {
    const t = normaliseTemplate({ fields: { surname: { x: "12.5", fontSizePt: 999, color: "red", align: "bogus" } }, printOffset: { xMm: 50 } });
    expect(t.fields.surname.x).toBe(12.5);
    expect(t.fields.surname.fontSizePt).toBe(40);
    expect(t.fields.surname.color).toBe("#18213F");
    expect(t.fields.surname.align).toBe("start");
    expect(t.printOffset.xMm).toBe(10);
    expect(t.fields.givenName).toBeDefined();
  });
});

describe("text fitting", () => {
  const f = DEFAULT_TEMPLATE.fields.surname;
  const opts = { fontSizePt: f.fontSizePt, minFontSizePt: f.minFontSizePt, maxWidth: f.maxWidth, family: f.fontFamily, weight: f.fontWeight, fit: f.fit };

  it("keeps the configured size for short names", () => {
    expect(fitText("SONI", opts).fontSizePt).toBe(f.fontSizePt);
  });

  it("shrinks long names to fit the field", () => {
    const fit = fitText("VENKATARAGHAVAN-SUBRAMANIAM", opts);
    expect(fit.fontSizePt).toBeLessThan(f.fontSizePt);
    expect(fit.fontSizePt).toBeGreaterThanOrEqual(f.minFontSizePt);
    expect(fit.estimatedWidth).toBeLessThanOrEqual(f.maxWidth + 1e-9);
  });

  it("condenses as a last resort so text never overflows", () => {
    const fit = fitText("W".repeat(120), opts);
    expect(fit.fontSizePt).toBe(f.minFontSizePt);
    expect(fit.textLength).toBe(f.maxWidth);
  });

  it("measures with real font metrics", () => {
    // IBM Plex Sans: "W" is much wider than "i".
    expect(measureTextMm("W", 10, "sans", 600)).toBeGreaterThan(measureTextMm("i", 10, "sans", 600) * 2);
    expect(measureTextMm("AB", 10, "mono", 500)).toBeCloseTo(2 * 0.6 * 10 * PT_TO_MM);
  });

  it("treats combining marks as zero width and CJK as full width", () => {
    expect(measureTextMm("e\u{301}", 10, "sans", 400)).toBeCloseTo(measureTextMm("e", 10, "sans", 400));
    expect(measureTextMm("李", 10, "sans", 400)).toBeCloseTo(10 * PT_TO_MM);
  });
});

describe("sticker rendering", () => {
  it("renders a 75 × 45 mm SVG with the background", () => {
    const svg = render();
    expect(svg).toContain('viewBox="0 0 75 45"');
    expect(svg).toContain('width="75mm"');
    expect(svg).toContain('height="45mm"');
    expect(svg).toContain(DEFAULT_TEMPLATE.background.src);
  });

  it("does not render field labels (they are part of the artwork)", () => {
    const svg = render();
    for (const label of ["TYPE", "PASSPORT NO.", "PLACE OF ISSUE", "SURNAME", "GIVEN NAME", "MEMBERSHIP", "DATE OF ISSUE"]) {
      expect(svg).not.toContain(`>${label}<`);
    }
  });

  it("populates every value", () => {
    const svg = render();
    for (const v of ["DELK8S000142", "New Delhi", "SONI", "SATYAM", "Kubernetes", "08", "12", "2026"]) {
      expect(textEl(svg, v), v).not.toBeNull();
    }
  });

  it("no longer prints the passport type", () => {
    expect(textEl(render(), "P")).toBeNull();
  });

  it("leaves the date blank while pending", () => {
    const svg = render({ issueDate: null });
    expect(textEl(svg, "2026")).toBeNull();
  });

  it("variable-data mode omits the background and mask but keeps positions", () => {
    const full = render();
    const variable = render({}, { mode: "variable" });
    expect(variable).not.toContain(DEFAULT_TEMPLATE.background.src);
    expect(variable).not.toContain(DEFAULT_TEMPLATE.codeMask.color + '"/>');
    expect(textEl(variable, "SONI")).toEqual(textEl(full, "SONI"));
  });

  it("applies printer offsets only when printing", () => {
    const t = normaliseTemplate({ ...DEFAULT_TEMPLATE, printOffset: { xMm: 1.5, yMm: -0.5 } });
    expect(renderStickerSvg(t, base, { mode: "full" })).toContain("translate(0 0)");
    expect(renderStickerSvg(t, base, { mode: "full", applyPrintOffset: true })).toContain("translate(1.5 -0.5)");
  });

  it("renders the photo only when available", () => {
    expect(render({}, { photoHref: null })).not.toContain("clip-path");
    expect(render({}, { photoHref: "/api/photos/x" })).toContain('href="/api/photos/x"');
  });

  it("escapes markup in names", () => {
    const svg = render({ givenName: '<script>alert("x")</script>' });
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;SCRIPT&gt;");
  });

  it("preserves Unicode spelling", () => {
    const svg = render({ surname: "Ångström-Müller", givenName: "अर्जुन" });
    expect(svg).toContain("ÅNGSTRÖM-MÜLLER");
    expect(svg).toContain("अर्जुन");
  });

  it("does not uppercase when that would change spelling", () => {
    expect(displayCase("Weiß", "uppercase")).toBe("Weiß");
    expect(displayCase("  soni  ", "uppercase")).toBe("SONI");
    expect(displayCase("de la Cruz", "none")).toBe("de la Cruz");
  });

  it("shrinks long names in the rendered output", () => {
    const svg = render({ surname: "Venkataraghavan-Subramaniam Ramachandran" });
    const el = textEl(svg, "VENKATARAGHAVAN-SUBRAMANIAM RAMACHANDRAN")!;
    expect(el.size).toBeLessThan(DEFAULT_TEMPLATE.fields.surname.fontSizePt * PT_TO_MM);
  });

  it("escapes XML special characters", () => {
    expect(escapeXml(`a&b<c>"d'`)).toBe("a&amp;b&lt;c&gt;&quot;d&apos;");
  });
});

describe("decorative identification code", () => {
  it("produces two 44-character lines in the template's style", () => {
    const [l1, l2] = decorativeCode(base);
    expect(l1).toBe("P<DELSONI<<SATYAM" + "<".repeat(44 - 17));
    expect(l2.startsWith("DELK8S000142<CLOUD<NATIVE<<CNCG<NEW<DELHI")).toBe(true);
    expect(l1).toHaveLength(CODE_LINE_LENGTH);
    expect(l2).toHaveLength(CODE_LINE_LENGTH);
  });

  it("is not an ICAO MRZ (community text, no nationality/check digits)", () => {
    const [, l2] = decorativeCode(base);
    expect(l2).toContain("CLOUD<NATIVE");
    expect(l2).not.toMatch(/^[A-Z0-9<]{9}\d[A-Z]{3}\d{6}/);
  });

  it("transliterates accents and handles non-Latin names", () => {
    expect(toCodeChars("Ångström-Müller")).toBe("ANGSTROM<MULLER");
    expect(toCodeChars("Weiß")).toBe("WEISS");
    expect(decorativeCode({ ...base, surname: "शर्मा", givenName: "अर्जुन" })[0]).toBe("P<DELCOMMUNITY<<MEMBER".padEnd(44, "<"));
  });

  it("truncates very long names", () => {
    const [l1] = decorativeCode({ ...base, surname: "A".repeat(80) });
    expect(l1).toHaveLength(44);
  });
});
