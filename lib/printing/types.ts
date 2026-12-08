import type { PrintMode } from "@/lib/sticker/types";

/** One physical sticker, already rendered to a standalone SVG in millimetre units. */
export interface PrintPage {
  svg: string;
  label: string;
}

export interface PrintRequestMeta {
  mode: PrintMode;
  widthMm: number;
  heightMm: number;
}

/** A running print submission. `cleanup` removes any temporary DOM once the operator has confirmed the outcome. */
export interface PrintHandle {
  cleanup(): void;
}

/**
 * Output channel for stickers. The browser driver (native print dialog) is the only one
 * shipped. A Zebra ZPL, CUPS/IPP or QZ Tray driver can implement this interface and be
 * selected in lib/printing/drivers.ts; registration, issuing and print-job recording do
 * not change, because they only deal in PrintPage[] and job ids.
 */
export interface PrintDriver {
  id: string;
  label: string;
  /** Whether the driver can tell us that the printer actually printed. The browser cannot. */
  reportsCompletion: boolean;
  submit(pages: PrintPage[], meta: PrintRequestMeta): Promise<PrintHandle>;
}
