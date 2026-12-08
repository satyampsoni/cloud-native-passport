# Printing

## Modes

| Mode | Prints | For |
| --- | --- | --- |
| **Full sticker** | Artwork + attendee data | Blank adhesive labels on colour printers (inkjet/laser/colour label printers) |
| **Variable data** | Attendee data only (no artwork, no code mask) | Pre-printed branded rolls on monochrome thermal-transfer/direct-thermal label printers |

Both modes use the same millimetre coordinates and page size. The mode toggle on the desk is remembered per browser.

## How a print works

1. **Print sticker** records a print job (`submitted`) *before* the dialog opens. A per-click request id makes retries idempotent; if the passport already has an unconfirmed job the desk asks before printing again (and marks the old job `cancelled`).
2. The stickers are rendered into a print-only container with
   ```css
   @page { size: 75mm 45mm; margin: 0; }
   ```
   — one page per sticker; every other element of the page is hidden in print.
3. The browser's native print dialog opens.
4. Afterwards the desk asks **“Did the stickers print correctly?”** — the browser cannot know whether paper came out. Mark *Printed correctly*, *Failed* (with an optional note), or *Nothing was printed*. Bulk prints can be confirmed per sticker. Unconfirmed jobs stay *awaiting confirmation* and can be resolved later from **Print history**.

**Download PDF** builds the same stickers with pdf-lib: exactly one 75 × 45 mm page per sticker, rendered at 600 DPI (JPEG for full mode, PNG for variable data). Downloading a PDF does not create a print job.

## Printer configuration

In the browser print dialog (Chrome/Edge recommended):
- **Destination**: the label printer.
- **Paper size**: a 75 × 45 mm label stock. Create it in the printer driver if it is not listed (macOS: *Paper Size → Manage Custom Sizes*, margins 0; Windows: *Printer properties → Preferences → Page Setup → New*; CUPS: `PageSize=Custom.75x45mm`). On Zebra/TSC/Brother drivers set the label width 75 mm, height 45 mm, gap/black-mark media as appropriate.
- **Margins**: None. **Scale**: 100% / Actual size (not “Fit to page”).
- **Background graphics**: on (full-sticker mode).
- **Headers and footers**: off.
- Orientation: landscape is implied by the page size; if the driver rotates the label, set the driver's orientation to landscape (or rotate 90°/180°).
- For thermal printers, choose the driver's *graphics/dithering: none or threshold* setting for crisp text, and adjust darkness/speed on the printer.

Chrome remembers the last destination, paper and margins per printer, so this is a one-time setup per desk.

## Calibration

1. Open **Template**, click **Test print · full** (blank labels) or **Test print · variable** (pre-printed roll).
2. The test sticker includes a 0.3 mm frame at the label edge, a centre cross and 5 mm ticks.
3. Measure how far the frame is from the physical label edge. Enter the correction in **Horizontal/Vertical offset (mm)** — positive X moves right, positive Y moves down — test again, and **Save template**. Offsets are stored with the template and applied to all prints and PDFs.
4. If a single field is off relative to the artwork (rather than the whole print), drag it in the editor or type exact coordinates.

## Direct printing (no print dialog)

Every print control has a **Send to** picker. *Print dialog* uses the browser's print dialog (works everywhere). Picking a printer sends the sticker **straight to that printer**:

1. The browser renders each sticker into a 75 × 45 mm-per-page PDF (fonts, photo and artwork embedded).
2. `POST /api/admin/print` (admins only) hands it to the operating system's print system with `lp -d <printer> -o media=Custom.75x45mm -o print-scaling=none`.
3. The confirmation dialog shows the CUPS job and whether the printer has finished it. You still confirm *Printed correctly* / *Failed*, because a finished job does not prove the label came out right.

The printer list comes from `lpstat` (macOS/Linux, CUPS). Add the label printer in System Settings → Printers first. Direct printing only works when the server runs **on the desk computer** (`npm run dev` or `npm run build && npm start`); a Vercel deployment cannot reach a printer on your desk, so it offers only the print dialog. If the printer's driver names the label size differently, set `DIRECT_PRINT_MEDIA` (check with `lpoptions -p <printer> -l`).

If sending fails, the print jobs are recorded as cancelled so the sticker can be printed again immediately.

## Adding another printer driver

Printing goes through the `PrintDriver` interface in `lib/printing/types.ts`. Registration, issuing, job recording and confirmation don't depend on a particular driver. A Zebra ZPL driver could rasterise the same SVG into `^GF` graphics; a QZ Tray driver would submit the PDF from `buildStickerPdf`.
