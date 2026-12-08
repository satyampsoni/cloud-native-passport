"use client";
import { memo, useMemo } from "react";
import { renderStickerSvg } from "@/lib/sticker/render";
import { previewBackground } from "@/lib/sticker/preview";
import type { PrintMode, StickerData, StickerTemplate } from "@/lib/sticker/types";

/** Screen preview of a sticker. Uses the same SVG renderer as printing and PDF export. */
export const StickerView = memo(function StickerView({
  template,
  data,
  mode,
  photoUrl,
  idPrefix,
  className,
}: {
  template: StickerTemplate;
  data: StickerData;
  mode: PrintMode;
  photoUrl: string | null;
  idPrefix: string;
  className?: string;
}) {
  const svg = useMemo(
    () =>
      renderStickerSvg(template, data, {
        mode,
        backgroundHref: previewBackground(template.background.src),
        photoHref: photoUrl,
        idPrefix,
        width: "100%",
        height: "100%",
        paperBackground: true,
      }),
    [template, data, mode, photoUrl, idPrefix],
  );
  return (
    <div
      className={className}
      style={{ aspectRatio: `${template.widthMm} / ${template.heightMm}` }}
      role="img"
      aria-label={`Passport sticker preview for ${data.givenName} ${data.surname}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
});
