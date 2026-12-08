export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const BACKGROUND_MAX_BYTES = 4 * 1024 * 1024;

export type ImageType = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

/** Detect the real file type from magic bytes; the browser-supplied MIME type is not trusted. */
export function sniffImage(bytes: Uint8Array): ImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b))
    return { mime: "image/png", ext: "png" };
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  )
    return { mime: "image/webp", ext: "webp" };
  return null;
}

/** Width/height from a PNG's IHDR chunk. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (sniffImage(bytes)?.mime !== "image/png" || bytes.length < 24) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

export type PhotoCheck = { ok: true; bytes: Uint8Array; type: ImageType } | { ok: false; error: string };

export async function checkPhoto(file: File | null | undefined): Promise<PhotoCheck | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > PHOTO_MAX_BYTES) return { ok: false, error: "Photo must be 2 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return { ok: false, error: "Photo must be a JPEG, PNG or WebP image." };
  return { ok: true, bytes, type };
}
