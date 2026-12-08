import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

/**
 * Direct printing through the operating system's print system (CUPS on macOS and Linux).
 * Works when the Next.js server runs on the desk computer the printer is connected to
 * (`npm run dev` / `npm start` on the laptop). It cannot work on Vercel: a cloud function
 * has no access to a printer on your desk.
 */
const run = promisify(execFile);
const ENV = { ...process.env, LANG: "C", LC_ALL: "C" };

export interface PrinterInfo {
  name: string;
  state: "idle" | "printing" | "disabled" | "unknown";
}

export function directPrintStatus(): { available: true } | { available: false; reason: string } {
  if (process.env.DIRECT_PRINT === "false") return { available: false, reason: "Direct printing is turned off (DIRECT_PRINT=false)." };
  if (process.env.VERCEL)
    return { available: false, reason: "Direct printing needs the app to run on the computer the printer is connected to." };
  if (process.platform === "win32") return { available: false, reason: "Direct printing supports macOS and Linux (CUPS)." };
  return { available: true };
}

export const isDryRun = () => process.env.DIRECT_PRINT_DRY_RUN === "true";

/** Parses `lpstat -p` and `lpstat -d` output. Exported for tests. */
export function parseLpstat(printersOut: string, defaultOut: string): { printers: PrinterInfo[]; defaultPrinter: string | null } {
  const printers: PrinterInfo[] = [];
  for (const line of printersOut.split("\n")) {
    const m = /^printer (\S+) (?:is )?(idle|now printing|disabled)/.exec(line);
    if (!m) continue;
    printers.push({ name: m[1], state: m[2] === "idle" ? "idle" : m[2] === "disabled" ? "disabled" : "printing" });
  }
  const d = /system default destination: (\S+)/.exec(defaultOut);
  return { printers, defaultPrinter: d ? d[1] : null };
}

export async function listPrinters(): Promise<{ printers: PrinterInfo[]; defaultPrinter: string | null }> {
  if (isDryRun()) return { printers: [{ name: "Dry_run_printer", state: "idle" }], defaultPrinter: "Dry_run_printer" };
  const [p, d] = await Promise.all([
    run("lpstat", ["-p"], { env: ENV, timeout: 5000 }).catch((e) => ({ stdout: String(e.stdout ?? "") })),
    run("lpstat", ["-d"], { env: ENV, timeout: 5000 }).catch((e) => ({ stdout: String(e.stdout ?? "") })),
  ]);
  return parseLpstat(p.stdout, d.stdout);
}

/** lp output: "request id is Brother_DCP-123 (1 file(s))" */
export function parseJobId(out: string): string | null {
  return /request id is (\S+)/.exec(out)?.[1] ?? null;
}

export async function sendToPrinter(
  printer: string,
  pdf: Uint8Array,
  opts: { widthMm: number; heightMm: number; title: string },
): Promise<{ jobId: string }> {
  const { printers } = await listPrinters();
  // Only names reported by the print system are accepted; arguments go to execFile, never a shell.
  if (!printers.some((p) => p.name === printer)) throw new Error(`Printer "${printer}" was not found.`);

  if (isDryRun()) {
    const dir = path.join(process.cwd(), ".data", "print-spool");
    await mkdir(dir, { recursive: true });
    const jobId = `dry-run-${Date.now()}`;
    await writeFile(path.join(dir, `${jobId}.pdf`), pdf);
    return { jobId };
  }

  const dir = await mkdtemp(path.join(tmpdir(), "passport-print-"));
  const file = path.join(dir, "stickers.pdf");
  try {
    await writeFile(file, pdf);
    const media = process.env.DIRECT_PRINT_MEDIA || `Custom.${opts.widthMm}x${opts.heightMm}mm`;
    const extra = (process.env.DIRECT_PRINT_OPTIONS ?? "").split(/\s+/).filter(Boolean).flatMap((o) => ["-o", o]);
    const { stdout } = await run(
      "lp",
      ["-d", printer, "-t", opts.title.slice(0, 120), "-o", `media=${media}`, "-o", "print-scaling=none", ...extra, file],
      { env: ENV, timeout: 20_000 },
    );
    const jobId = parseJobId(stdout);
    if (!jobId) throw new Error("The print system did not accept the job.");
    return { jobId };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Could not send to ${printer}: ${msg.split("\n").find((l) => l.startsWith("lp:")) ?? msg}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export type JobState = "queued" | "completed" | "unknown";

export async function jobState(jobId: string): Promise<JobState> {
  if (isDryRun()) return "completed";
  const ls = (which: string) =>
    run("lpstat", ["-W", which, "-o"], { env: ENV, timeout: 5000 }).then(
      (r) => r.stdout,
      () => "",
    );
  const [pending, done] = await Promise.all([ls("not-completed"), ls("completed")]);
  const has = (out: string) => out.split("\n").some((l) => l.split(/\s+/)[0] === jobId);
  if (has(pending)) return "queued";
  if (has(done)) return "completed";
  return "unknown";
}
