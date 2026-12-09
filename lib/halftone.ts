"use client";
import { DEFAULT_TEMPLATE } from "@/lib/sticker/default-template";

/**
 * Turns a photo into pure black dots on white (Atkinson error-diffusion dithering), one pixel per
 * printer dot at 600 dpi. Printers lay down black dots far faster than a full-colour photo, and
 * dithering at print resolution keeps faces sharp where a coarse halftone screen turns them to mush.
 */
const FRAME = DEFAULT_TEMPLATE.photo;
const DPI = 600;
const OUT_W = Math.round((FRAME.width / 25.4) * DPI);
const OUT_H = Math.round((FRAME.height / 25.4) * DPI);

/** Downscale in halving steps: one big drawImage jump aliases badly in some browsers. */
function cropAndScale(source: CanvasImageSource, width: number, height: number): CanvasImageSource {
  const scale = Math.max(OUT_W / width, OUT_H / height);
  const sw = OUT_W / scale;
  const sh = OUT_H / scale;
  let cur: CanvasImageSource = source;
  let cx = (width - sw) / 2, cy = (height - sh) / 2, cw = sw, ch = sh;
  while (cw / 2 >= OUT_W * 1.5) {
    const c = document.createElement("canvas");
    c.width = Math.round(cw / 2);
    c.height = Math.round(ch / 2);
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cur, cx, cy, cw, ch, 0, 0, c.width, c.height);
    cur = c;
    cx = 0; cy = 0; cw = c.width; ch = c.height;
  }
  const out = document.createElement("canvas");
  out.width = OUT_W;
  out.height = OUT_H;
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, OUT_W, OUT_H);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(cur, cx, cy, cw, ch, 0, 0, OUT_W, OUT_H);
  return out;
}

/** Separable box blur (radius r) used for the unsharp mask. */
function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += src[y * w + Math.min(w - 1, Math.max(0, x + k))];
      tmp[y * w + x] = s / n;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x];
      out[y * w + x] = s / n;
    }
  }
  return out;
}

export async function halftonePhoto(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const canvas = cropAndScale(source, width, height) as HTMLCanvasElement;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, OUT_W, OUT_H);
  const px = img.data;

  // Luminance, stretched so the darkest and lightest 1% become black and white (phone photos are often flat).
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

  // Unsharp mask so eyes, hair and edges survive the dithering.
  const blur = boxBlur(lum, OUT_W, OUT_H, 2);
  const v = new Float32Array(lum.length);
  for (let i = 0; i < lum.length; i++) {
    const sharp = lum[i] + 0.8 * (lum[i] - blur[i]);
    v[i] = Math.min(1, Math.max(0, (sharp - lo) / (hi - lo)));
  }

  // Atkinson dithering: spreads 3/4 of the error, which keeps highlights (skin) clean and edges crisp.
  for (let y = 0; y < OUT_H; y++) {
    for (let x = 0; x < OUT_W; x++) {
      const i = y * OUT_W + x;
      const on = v[i] < 0.5 ? 0 : 1;
      const e = (v[i] - on) / 8;
      if (x + 1 < OUT_W) v[i + 1] += e;
      if (x + 2 < OUT_W) v[i + 2] += e;
      if (y + 1 < OUT_H) {
        if (x > 0) v[i + OUT_W - 1] += e;
        v[i + OUT_W] += e;
        if (x + 1 < OUT_W) v[i + OUT_W + 1] += e;
      }
      if (y + 2 < OUT_H) v[i + 2 * OUT_W] += e;
      const c = on * 255;
      px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = c;
      px[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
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
