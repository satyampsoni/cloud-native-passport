import jsQR from "jsqr";
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { DEFAULT_TEMPLATE } from "@/lib/sticker/default-template";
import { passportQrText, parsePassportScan, qrPath } from "@/lib/sticker/qr";
import { renderStickerSvg, SAMPLE_STICKERS } from "@/lib/sticker/render";

describe("passport QR code", () => {
  const CODE = "3F9A0C77B21E4D8805AA61C2";

  it("holds only an opaque code: no link, name or passport number", () => {
    const text = passportQrText(CODE);
    expect(text).toBe("CNP1:" + CODE);
    expect(text).not.toMatch(/HTTP|DELK8S|\//i);
    // Alphanumeric mode keeps it at version 2 (25 modules).
    expect(QRCode.create(text, { errorCorrectionLevel: "M" }).modules.size).toBe(25);
  });

  it("reads passport codes, typed passport numbers and early link-style stickers", () => {
    expect(parsePassportScan("CNP1:" + CODE)).toEqual({ kind: "code", code: CODE });
    expect(parsePassportScan(" cnp1:" + CODE.toLowerCase() + " ")).toEqual({ kind: "code", code: CODE });
    expect(parsePassportScan("  delk8s000007 ")).toEqual({ kind: "number", number: "DELK8S000007" });
    expect(parsePassportScan("HTTPS://CLOUD-NATIVE-PASSPORT.VERCEL.APP/P/DELK8S000042")).toEqual({ kind: "number", number: "DELK8S000042" });
    expect(parsePassportScan("CNP1:XYZ")).toBeNull();
    expect(parsePassportScan("https://example.com")).toBeNull();
  });

  it("draws a decodable code", () => {
    const text = passportQrText(CODE);
    const size = 200;
    const { d } = qrPath(text, size, 4);
    // Rasterise the path (only axis-aligned rectangles) into an RGBA buffer and decode it.
    const px = new Uint8ClampedArray(size * size * 4).fill(255);
    for (const m of d.matchAll(/M([\d.]+) ([\d.]+)h([\d.]+)v([\d.]+)h-[\d.]+z/g)) {
      const [x, y, w, h] = m.slice(1).map(Number);
      for (let yy = Math.round(y); yy < Math.round(y + h); yy++)
        for (let xx = Math.round(x); xx < Math.round(x + w); xx++) px.fill(0, (yy * size + xx) * 4, (yy * size + xx) * 4 + 3);
    }
    expect(jsQR(px, size, size)?.data).toBe(text);
  });

  it("appears on the sticker in both print modes, and as a sample before a code exists", () => {
    const data = { ...SAMPLE_STICKERS.standard.data, qrCode: CODE };
    for (const mode of ["full", "variable"] as const) expect(renderStickerSvg(DEFAULT_TEMPLATE, data, { mode })).toContain('shape-rendering="crispEdges"');
    const preview = renderStickerSvg(DEFAULT_TEMPLATE, { ...data, passportNumber: "DELK8S······" }, { mode: "full" });
    expect(preview).toContain('shape-rendering="crispEdges"');
  });
});
