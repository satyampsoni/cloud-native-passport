"use client";
import { DEFAULT_TEMPLATE } from "@/lib/sticker/default-template";

/**
 * Turns a photo into a black-and-white halftone: one black dot per grid cell, sized by how dark
 * that part of the photo is. Printers lay down black dots on white far faster than a full-colour
 * photo, and the result still reads as a portrait at sticker size.
 */
const FRAME = DEFAULT_TEMPLATE.photo;
/** Output width in pixels (about 700 dpi across the photo frame). */
const OUT_W = 480;
const OUT_H = Math.round((OUT_W * FRAME.height) / FRAME.width);
/** Distance between dot centres, in output pixels (about 0.33 mm on the sticker). */
const CELL = 9;
/** Classic print screen angle: rows of dots at 45° are less noticeable than a square grid. */
const ANGLE = Math.PI / 4;

export async function halftonePhoto(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  // 1. Centre-crop to the sticker's photo frame and read the pixels.
  const scale = Math.max(OUT_W / width, OUT_H / height);
  const sw = OUT_W / scale;
  const sh = OUT_H / scale;
  const src = document.createElement("canvas");
  src.width = OUT_W;
  src.height = OUT_H;
  const sctx = src.getContext("2d", { willReadFrequently: true })!;
  sctx.fillStyle = "#FFFFFF";
  sctx.fillRect(0, 0, OUT_W, OUT_H);
  sctx.drawImage(source, (width - sw) / 2, (height - sh) / 2, sw, sh, 0, 0, OUT_W, OUT_H);
  const px = sctx.getImageData(0, 0, OUT_W, OUT_H).data;

  // 2. Luminance, stretched so the darkest and lightest 1% become black and white (phone photos are often flat).
  const lum = new Float32Array(OUT_W * OUT_H);
  const hist = new Uint32Array(256);
  for (let i = 0; i < lum.length; i++) {
    const v = 0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2];
    lum[i] = v;
    hist[Math.min(255, Math.round(v))]++;
  }
  const pct = (p: number) => {
    let acc = 0;
    for (let v = 0; v < 256; v++) if ((acc += hist[v]) >= lum.length * p) return v;
    return 255;
  };
  const lo = pct(0.01);
  const hi = Math.max(lo + 1, pct(0.99));

  // 3. Summed-area table so each cell's average brightness is O(1).
  const W1 = OUT_W + 1;
  const sat = new Float64Array(W1 * (OUT_H + 1));
  for (let y = 0; y < OUT_H; y++) {
    let row = 0;
    for (let x = 0; x < OUT_W; x++) {
      row += lum[y * OUT_W + x];
      sat[(y + 1) * W1 + x + 1] = sat[y * W1 + x + 1] + row;
    }
  }
  const boxMean = (cx: number, cy: number) => {
    const h = CELL / 2;
    const x0 = Math.max(0, Math.floor(cx - h)), x1 = Math.min(OUT_W, Math.ceil(cx + h));
    const y0 = Math.max(0, Math.floor(cy - h)), y1 = Math.min(OUT_H, Math.ceil(cy + h));
    if (x1 <= x0 || y1 <= y0) return 255;
    const sum = sat[y1 * W1 + x1] - sat[y0 * W1 + x1] - sat[y1 * W1 + x0] + sat[y0 * W1 + x0];
    return sum / ((x1 - x0) * (y1 - y0));
  };

  // 4. Draw a dot per cell on a rotated grid; dot area matches the darkness of the cell.
  const out = document.createElement("canvas");
  out.width = OUT_W;
  out.height = OUT_H;
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, OUT_W, OUT_H);
  ctx.fillStyle = "#000000";
  const cos = Math.cos(ANGLE), sin = Math.sin(ANGLE);
  const reach = Math.ceil(Math.hypot(OUT_W, OUT_H) / CELL / 2) + 1;
  const mx = OUT_W / 2, my = OUT_H / 2;
  ctx.beginPath();
  for (let j = -reach; j <= reach; j++) {
    for (let i = -reach; i <= reach; i++) {
      const cx = mx + (i * cos - j * sin) * CELL;
      const cy = my + (i * sin + j * cos) * CELL;
      if (cx < -CELL || cy < -CELL || cx > OUT_W + CELL || cy > OUT_H + CELL) continue;
      const t = Math.min(1, Math.max(0, (boxMean(cx, cy) - lo) / (hi - lo)));
      const dark = Math.pow(1 - t, 1.15); // keep highlights (skin) clean
      const r = CELL * Math.sqrt(dark / Math.PI) * 1.08;
      if (r < 0.6) continue;
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();

  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, "image/png"));
  if (!blob) throw new Error("Could not process that image.");
  return blob;
}

const MAX_SOURCE_BYTES = 25 * 1024 * 1024;

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> {
  // createImageBitmap honours EXIF orientation; some browsers reject the options object, so retry without it.
  for (const attempt of [() => createImageBitmap(file, { imageOrientation: "from-image" }), () => createImageBitmap(file)]) {
    try {
      const bmp = await attempt();
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {}
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/** Turn the photo into black halftone dots on the device: small to upload and quick for the printer. */
export async function preparePhoto(file: File): Promise<Blob> {
  if (file.size > MAX_SOURCE_BYTES) throw new Error("That image is too large (max 25 MB).");
  let decoded;
  try {
    decoded = await decode(file);
  } catch {
    // Browser can't decode it (e.g. HEIC outside Safari). Send as-is if the server can accept it.
    if (ACCEPTED.includes(file.type) && file.size <= 2 * 1024 * 1024) return file;
    throw new Error("This photo format isn't supported. Please choose a JPEG or PNG.");
  }
  try {
    return await halftonePhoto(decoded.source, decoded.width, decoded.height);
  } finally {
    decoded.close?.();
  }
}
