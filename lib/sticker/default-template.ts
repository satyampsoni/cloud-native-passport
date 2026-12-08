import raw from "@/config/sticker-template.json";
import type { StickerTemplate, StoredTemplate } from "./types";
import { normaliseTemplate } from "./validate";

/** The template shipped in config/sticker-template.json. Used until one is saved in the database. */
export const DEFAULT_TEMPLATE: StickerTemplate = normaliseTemplate(raw);

export function defaultStoredTemplate(): StoredTemplate {
  return { ...structuredClone(DEFAULT_TEMPLATE), id: null, version: 0, updatedAt: null };
}
