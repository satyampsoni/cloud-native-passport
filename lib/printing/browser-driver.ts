"use client";
import type { PrintDriver, PrintPage, PrintRequestMeta } from "./types";

const ROOT_ID = "sticker-print-root";

function printCss({ widthMm: w, heightMm: h }: PrintRequestMeta): string {
  return `
@page { size: ${w}mm ${h}mm; margin: 0; }
#${ROOT_ID} { display: none; }
@media print {
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; min-height: 0 !important; }
  body.printing-stickers > *:not(#${ROOT_ID}) { display: none !important; }
  #${ROOT_ID} { display: block !important; }
  #${ROOT_ID} .sticker-page { width: ${w}mm; height: ${h}mm; overflow: hidden; position: relative; break-after: page; page-break-after: always; break-inside: avoid; }
  #${ROOT_ID} .sticker-page:last-child { break-after: auto; page-break-after: auto; }
  #${ROOT_ID} .sticker-page > svg { display: block; width: ${w}mm; height: ${h}mm; }
  #${ROOT_ID} * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;
}

function preload(href: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = href;
  });
}

/** Native browser printing: one CSS page per sticker, everything else on the page hidden. */
export const browserDriver: PrintDriver = {
  id: "browser",
  label: "Browser print dialog",
  reportsCompletion: false,
  async submit(pages: PrintPage[], meta: PrintRequestMeta) {
    document.getElementById(ROOT_ID)?.remove();
    document.getElementById(ROOT_ID + "-style")?.remove();

    const style = document.createElement("style");
    style.id = ROOT_ID + "-style";
    style.textContent = printCss(meta);
    const root = document.createElement("div");
    root.id = ROOT_ID;
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = pages.map((p) => `<div class="sticker-page">${p.svg}</div>`).join("");
    document.head.append(style);
    document.body.append(root);
    document.body.classList.add("printing-stickers");

    const hrefs = new Set<string>();
    root.querySelectorAll("image").forEach((el) => {
      const href = el.getAttribute("href");
      if (href) hrefs.add(href);
    });
    await Promise.all([...hrefs].map(preload));
    await document.fonts.ready;
    // Let the browser lay out the new pages before the dialog snapshots them.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    window.print();

    return {
      cleanup() {
        root.remove();
        style.remove();
        document.body.classList.remove("printing-stickers");
      },
    };
  },
};
