import QRCode from "qrcode";
import { SITE_URL } from "@/lib/site";

export const PASSPORT_NUMBER_RE = /^DELK8S\d{6}$/;

/**
 * Text encoded in a passport's QR code: a short link to the organiser scan page.
 * Upper case so the QR uses alphanumeric mode (fewer, larger modules on a 13 mm code);
 * scheme and host are case-insensitive and /P/<number> redirects to /admin/scan.
 */
export function passportQrText(passportNumber: string): string {
  return `${SITE_URL}/P/${passportNumber}`.toUpperCase();
}

/** Reads a passport number from a scanned QR (link or bare number) or typed text. */
export function parsePassportScan(text: string): string | null {
  const m = /DELK8S\d{6}/i.exec(text.trim());
  return m ? m[0].toUpperCase() : null;
}

/** QR modules as one SVG path in a size × size box (mm), with a quiet zone of `margin` modules. */
export function qrPath(text: string, size: number, margin = 1): { d: string; modules: number } {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const count = qr.modules.size;
  const unit = size / (count + margin * 2);
  const r = (v: number) => Math.round(v * 10000) / 10000;
  let d = "";
  for (let y = 0; y < count; y++) {
    let x = 0;
    while (x < count) {
      if (!qr.modules.get(y, x)) {
        x++;
        continue;
      }
      const start = x;
      while (x < count && qr.modules.get(y, x)) x++;
      d += `M${r((start + margin) * unit)} ${r((y + margin) * unit)}h${r((x - start) * unit)}v${r(unit)}h${r(-(x - start) * unit)}z`;
    }
  }
  return { d, modules: count };
}
