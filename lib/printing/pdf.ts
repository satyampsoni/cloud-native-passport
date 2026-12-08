"use client";
import { PDFDocument } from "pdf-lib";

const MM_TO_PT = 72 / 25.4;

async function rasterise(svg: string, wPx: number, hPx: number, mime: "image/png" | "image/jpeg"): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "sync";
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = wPx;
    canvas.height = hPx;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.drawImage(img, 0, 0, wPx, hPx);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Rendering failed"))), mime, 0.92),
    );
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Builds a print-ready PDF with exactly one page of widthMm × heightMm per sticker.
 * Each page is the same SVG used for preview, rasterised by the browser at `dpi` so
 * Unicode names (Devanagari, CJK, …) are shaped correctly. SVGs must be self-contained
 * (embedded fonts and data: URI images).
 */
export async function buildStickerPdf(
  svgs: string[],
  opts: { widthMm: number; heightMm: number; dpi?: number; mode: "full" | "variable"; title?: string },
): Promise<Uint8Array> {
  const dpi = opts.dpi ?? 600;
  const wPx = Math.round((opts.widthMm / 25.4) * dpi);
  const hPx = Math.round((opts.heightMm / 25.4) * dpi);
  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.title ?? "Cloud Native Passport stickers");
  pdf.setCreator("Cloud Native Passport desk");
  const w = opts.widthMm * MM_TO_PT;
  const h = opts.heightMm * MM_TO_PT;
  for (const svg of svgs) {
    // Variable data is mostly white text on white: PNG keeps edges sharp for thermal printers.
    const bytes = await rasterise(svg, wPx, hPx, opts.mode === "full" ? "image/jpeg" : "image/png");
    const image = opts.mode === "full" ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
    const page = pdf.addPage([w, h]);
    page.drawImage(image, { x: 0, y: 0, width: w, height: h });
  }
  return pdf.save();
}

export function downloadBytes(bytes: Uint8Array, filename: string, type = "application/pdf") {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
