import jsQR from "jsqr";
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { DEFAULT_TEMPLATE } from "@/lib/sticker/default-template";
import { passportQrText, parsePassportScan, qrPath } from "@/lib/sticker/qr";
import { renderStickerSvg, SAMPLE_STICKERS } from "@/lib/sticker/render";

describe("passport QR code", () => {
  it("encodes an upper-case link so the code stays small", () => {
    const text = passportQrText("DELK8S000042");
    expect(text).toMatch(/^HTTPS:\/\/.+\/P\/DELK8S000042$/);
    // Alphanumeric mode keeps it at version 3 (29 modules) or smaller.
    expect(QRCode.create(text, { errorCorrectionLevel: "M" }).modules.size).toBeLessThanOrEqual(29);
  });

  it("reads passport numbers from links, bare numbers and typed text", () => {
    expect(parsePassportScan("HTTPS://CLOUD-NATIVE-PASSPORT.VERCEL.APP/P/DELK8S000042")).toBe("DELK8S000042");
    expect(parsePassportScan("  delk8s000007 ")).toBe("DELK8S000007");
    expect(parsePassportScan("https://example.com")).toBeNull();
  });

  it("draws a decodable code", () => {
    const text = passportQrText("DELK8S000042");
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

  it("appears on the sticker in both print modes, with a placeholder before a number exists", () => {
    const data = SAMPLE_STICKERS.standard.data;
    for (const mode of ["full", "variable"] as const) expect(renderStickerSvg(DEFAULT_TEMPLATE, data, { mode })).toContain('shape-rendering="crispEdges"');
    const preview = renderStickerSvg(DEFAULT_TEMPLATE, { ...data, passportNumber: "DELK8S······" }, { mode: "full" });
    expect(preview).not.toContain("crispEdges");
    expect(preview).toContain(">QR</text>");
  });
});
