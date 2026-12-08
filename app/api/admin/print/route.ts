import { adminOrNull } from "@/lib/data";
import { directPrintStatus, jobState, listPrinters, sendToPrinter } from "@/lib/printing/cups";

const MAX_PDF_BYTES = 40 * 1024 * 1024;
const JOB_ID = /^[\w.@-]{1,200}$/;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** GET: printers available for direct printing, or ?job=<id> for the state of a sent job. */
export async function GET(req: Request) {
  if (!(await adminOrNull())) return json({ error: "Unauthorised" }, 401);
  const status = directPrintStatus();
  if (!status.available) return json({ available: false, reason: status.reason, printers: [], defaultPrinter: null });
  const job = new URL(req.url).searchParams.get("job");
  if (job) {
    if (!JOB_ID.test(job)) return json({ error: "Bad job id" }, 400);
    return json({ state: await jobState(job) });
  }
  return json({ available: true, ...(await listPrinters()) });
}

/** POST a print-ready PDF (application/pdf) to ?printer=<name>&w=<mm>&h=<mm>. */
export async function POST(req: Request) {
  if (!(await adminOrNull())) return json({ error: "Unauthorised" }, 401);
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return json({ error: "Cross-site request refused" }, 403);
  const status = directPrintStatus();
  if (!status.available) return json({ error: status.reason }, 409);

  const url = new URL(req.url);
  const printer = url.searchParams.get("printer") ?? "";
  const w = Number(url.searchParams.get("w"));
  const h = Number(url.searchParams.get("h"));
  if (!printer || !(w > 0 && w <= 300 && h > 0 && h <= 300)) return json({ error: "Missing printer or sticker size" }, 400);

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_PDF_BYTES) return json({ error: "Print file is too large" }, 413);
  const pdf = new Uint8Array(await req.arrayBuffer());
  if (pdf.byteLength > MAX_PDF_BYTES) return json({ error: "Print file is too large" }, 413);
  if (new TextDecoder().decode(pdf.subarray(0, 5)) !== "%PDF-") return json({ error: "Not a PDF" }, 400);

  try {
    const title = (url.searchParams.get("title") ?? "Passport stickers").replace(/[^\w .,()-]/g, "");
    return json(await sendToPrinter(printer, pdf, { widthMm: w, heightMm: h, title }));
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Printing failed" }, 502);
  }
}
