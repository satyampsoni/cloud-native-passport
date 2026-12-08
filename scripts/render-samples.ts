// Renders the sample stickers to an HTML file for visual alignment checks.
// Usage: npx tsx scripts/render-samples.ts <out.html>
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_TEMPLATE } from "../lib/sticker/default-template";
import { fontFaceCss } from "../lib/sticker/fonts";
import { renderStickerSvg, SAMPLE_STICKERS } from "../lib/sticker/render";

const out = process.argv[2] ?? "samples.html";
const pub = resolve(__dirname, "../public");
const file = (u: string) => "file://" + pub + u;
const blocks = Object.entries(SAMPLE_STICKERS).flatMap(([key, s]) =>
  (["full", "variable"] as const).map(
    (mode) =>
      `<figure><figcaption>${s.label} — ${mode}</figcaption><div class="s">${renderStickerSvg(DEFAULT_TEMPLATE, s.data, {
        mode,
        idPrefix: key + mode,
        backgroundHref: file(DEFAULT_TEMPLATE.background.src),
        photoHref: key === "standard" ? file("/sample-photo.svg") : null,
        width: "100%",
        height: "100%",
        paperBackground: true,
      })}</div></figure>`,
  ),
);
writeFileSync(
  out,
  `<!doctype html><meta charset="utf-8"><style>${fontFaceCss(file)} body{margin:0;padding:16px;font:12px system-ui;background:#eee;display:grid;grid-template-columns:1fr 1fr;gap:16px} .s{width:780px;height:468px;box-shadow:0 0 0 1px #999} figure{margin:0}</style>${blocks.join("")}`,
);
console.log("wrote", out);
