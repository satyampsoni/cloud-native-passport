"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  confirmPrintAction,
  getStickerPayloadAction,
  issuePassportsAction,
  startPrintAction,
  type PrintPayload,
} from "@/app/admin/actions";
import { Modal } from "@/components/modal";
import { embeddedFontCss, toDataUrl } from "@/lib/printing/assets";
import { DEFAULT_DRIVER } from "@/lib/printing/drivers";
import { buildStickerPdf, downloadBytes } from "@/lib/printing/pdf";
import type { PrintHandle, PrintPage } from "@/lib/printing/types";
import { istDateString } from "@/lib/dates";
import { uuid } from "@/lib/uuid";
import { useToast } from "@/components/toast";
import { prettyPrinter, readPrintTarget } from "./use-print-target";
import { renderStickerSvg } from "@/lib/sticker/render";
import type { PrintMode, StickerTemplate } from "@/lib/sticker/types";

interface PrintArgs {
  passportIds: string[];
  mode: PrintMode;
}
interface TestArgs {
  mode: PrintMode;
  /** Unsaved template from the editor, so offsets can be calibrated before saving. */
  template?: StickerTemplate;
}

interface PrinterApi {
  busy: boolean;
  print(args: PrintArgs): Promise<void>;
  printTest(args: TestArgs): Promise<void>;
  downloadPdf(args: PrintArgs & { template?: StickerTemplate }): Promise<void>;
}

const Ctx = createContext<PrinterApi | null>(null);

export function usePrinter(): PrinterApi {
  const api = useContext(Ctx);
  if (!api) throw new Error("usePrinter must be used inside <PrinterProvider>");
  return api;
}

type DialogState =
  | { kind: "none" }
  | { kind: "error"; message: string }
  | { kind: "conflict"; numbers: string[]; args: PrintArgs }
  | { kind: "not-issued"; numbers: string[]; args: PrintArgs }
  | { kind: "confirm"; jobs: { id: string; label: string }[]; handle: PrintHandle; test: boolean; direct?: DirectJob };

interface DirectJob {
  printer: string;
  jobId: string;
}

/** Self-contained SVGs (embedded fonts, background and photos) rasterised into a 75 × 45 mm-per-page PDF. */
async function stickerPdf(
  stickers: PrintPayload["stickers"],
  template: StickerTemplate,
  mode: PrintMode,
  calibration = false,
): Promise<Uint8Array> {
  const [css, bg] = await Promise.all([embeddedFontCss(), toDataUrl(template.background.src)]);
  const svgs = await Promise.all(
    stickers.map(async (s, i) =>
      renderStickerSvg(template, s.data, {
        mode,
        backgroundHref: bg,
        photoHref: s.photoUrl ? await toDataUrl(s.photoUrl) : null,
        applyPrintOffset: true,
        idPrefix: `pdf${i}`,
        embeddedCss: css,
        calibration,
      }),
    ),
  );
  return buildStickerPdf(svgs, { widthMm: template.widthMm, heightMm: template.heightMm, mode });
}

/** Sends a PDF straight to a printer on the desk computer (CUPS), skipping the print dialog. */
async function sendDirect(printer: string, pdf: Uint8Array, template: StickerTemplate, title: string): Promise<DirectJob> {
  const q = new URLSearchParams({ printer, w: String(template.widthMm), h: String(template.heightMm), title });
  const res = await fetch(`/api/admin/print?${q}`, {
    method: "POST",
    headers: { "Content-Type": "application/pdf" },
    body: pdf as BlobPart,
  });
  const body = (await res.json().catch(() => ({}))) as { jobId?: string; error?: string };
  if (!res.ok || !body.jobId) throw new Error(body.error ?? "The printer did not accept the stickers.");
  return { printer, jobId: body.jobId };
}

function pages(payload: PrintPayload, template: StickerTemplate, mode: PrintMode, test: boolean): PrintPage[] {
  return payload.stickers.map((s, i) => ({
    label: s.label,
    svg: renderStickerSvg(template, s.data, {
      mode,
      photoHref: s.photoUrl,
      applyPrintOffset: true,
      idPrefix: `print${i}`,
      calibration: test,
    }),
  }));
}

export function PrinterProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<DialogState>({ kind: "none" });
  const busyRef = useRef(false);

  const guard = useCallback(async (fn: () => Promise<void>) => {
    // Synchronous re-entrancy guard: a double click cannot start two submissions.
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      setDialog({ kind: "error", message: e instanceof Error ? e.message : "Printing failed." });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const submit = useCallback(
    async (args: PrintArgs & { supersede?: boolean; test?: boolean; template?: StickerTemplate }) => {
      const res = await startPrintAction({
        passportIds: args.passportIds,
        mode: args.mode,
        requestId: uuid(),
        supersede: args.supersede,
        test: args.test,
      });
      if (!res.ok) {
        if (res.reason === "open-jobs")
          setDialog({ kind: "conflict", numbers: res.conflicts.map((c) => c.passportNumber), args });
        else setDialog({ kind: "not-issued", numbers: res.passportNumbers, args });
        return;
      }
      const template = args.template ?? res.payload.template;
      const target = readPrintTarget();
      let handle: PrintHandle = { cleanup() {} };
      let direct: DirectJob | undefined;
      if (target === "browser") {
        const p = pages(res.payload, template, args.mode, Boolean(args.test));
        handle = await DEFAULT_DRIVER.submit(p, { mode: args.mode, widthMm: template.widthMm, heightMm: template.heightMm });
      } else {
        try {
          const pdf = await stickerPdf(res.payload.stickers, template, args.mode, Boolean(args.test));
          const title = args.test ? "Passport test print" : res.payload.stickers.map((s) => s.data.passportNumber).join(" ");
          direct = await sendDirect(target.printer, pdf, template, title);
        } catch (e) {
          // Nothing reached the printer: close the jobs so the sticker can be printed again straight away.
          if (res.jobs.length) await confirmPrintAction({ jobIds: res.jobs.map((j) => j.id), status: "cancelled" });
          router.refresh();
          throw e;
        }
      }
      const labelOf = new Map(res.payload.stickers.map((s) => [s.passportId, s.label]));
      setDialog({
        kind: "confirm",
        handle,
        direct,
        test: Boolean(args.test),
        jobs: res.jobs.map((j) => ({ id: j.id, label: labelOf.get(j.passportId) ?? "Test print" })),
      });
    },
    [router],
  );

  const api = useMemo<PrinterApi>(
    () => ({
      busy,
      print: (args) => guard(() => submit(args)),
      printTest: (args) => guard(() => submit({ passportIds: [], mode: args.mode, test: true, template: args.template })),
      downloadPdf: (args) =>
        guard(async () => {
          const payload = await getStickerPayloadAction(args.passportIds);
          const template = args.template ?? payload.template;
          const bytes = await stickerPdf(payload.stickers, template, args.mode);
          const name = payload.stickers.length === 1 ? payload.stickers[0].data.passportNumber : `${payload.stickers.length}-stickers`;
          downloadBytes(bytes, `passport-${name}-${args.mode}-${istDateString()}.pdf`);
        }),
    }),
    [busy, guard, submit],
  );

  const close = () => setDialog({ kind: "none" });

  return (
    <Ctx.Provider value={api}>
      {children}
      <Modal open={dialog.kind === "error"} onClose={close} title="Printing problem">
        {dialog.kind === "error" && <p className="text-muted">{dialog.message}</p>}
        <div className="mt-5 flex justify-end">
          <button className="btn-secondary" onClick={close}>Close</button>
        </div>
      </Modal>

      <Modal open={dialog.kind === "conflict"} onClose={close} title="Already sent to the printer">
        {dialog.kind === "conflict" && (
          <>
            <p className="text-muted">
              {dialog.numbers.join(", ")} {dialog.numbers.length === 1 ? "has" : "have"} a print job that has not been
              confirmed yet. Check the printer before sending it again.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-secondary" onClick={close}>Don&apos;t print</button>
              <button
                className="btn-primary"
                onClick={() => {
                  const args = dialog.args;
                  close();
                  void guard(() => submit({ ...args, supersede: true }));
                }}
              >
                Print again
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={dialog.kind === "not-issued"} onClose={close} title="Passport not issued yet">
        {dialog.kind === "not-issued" && (
          <>
            <p className="text-muted">
              {dialog.numbers.join(", ")} {dialog.numbers.length === 1 ? "is" : "are"} still pending. Issuing sets
              today&apos;s date (IST) as the date of issue.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-secondary" onClick={close}>Cancel</button>
              <button
                className="btn-primary"
                onClick={() => {
                  const args = dialog.args;
                  close();
                  void guard(async () => {
                    await issuePassportsAction(args.passportIds);
                    await submit(args);
                  });
                }}
              >
                Issue and print
              </button>
            </div>
          </>
        )}
      </Modal>

      {dialog.kind === "confirm" && (
        <ConfirmPrint
          key={dialog.jobs.map((j) => j.id).join()}
          jobs={dialog.jobs}
          test={dialog.test}
          direct={dialog.direct}
          onDone={async (printed, failed, cancelled, note) => {
            await Promise.all([
              printed.length && confirmPrintAction({ jobIds: printed, status: "printed" }),
              failed.length && confirmPrintAction({ jobIds: failed, status: "failed", note }),
              cancelled.length && confirmPrintAction({ jobIds: cancelled, status: "cancelled" }),
            ]);
            dialog.handle.cleanup();
            close();
            const parts = [printed.length && `${printed.length} printed`, failed.length && `${failed.length} failed`].filter(Boolean);
            if (!dialog.test) toast(parts.length ? `Saved: ${parts.join(", ")}` : "Print cancelled", failed.length ? "error" : parts.length ? "success" : "info");
            router.refresh();
          }}
        />
      )}
    </Ctx.Provider>
  );
}

const JOB_TEXT = {
  queued: "In the printer queue…",
  completed: "The printer has finished the job.",
  unknown: "Sent.",
} as const;

function DirectJobStatus({ job }: { job: DirectJob }) {
  const [state, setState] = useState<keyof typeof JOB_TEXT>("queued");
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const r = await fetch(`/api/admin/print?job=${encodeURIComponent(job.jobId)}`, { cache: "no-store" }).catch(() => null);
      const body = r?.ok ? ((await r.json()) as { state: keyof typeof JOB_TEXT }) : null;
      if (!live) return;
      if (body) setState(body.state);
      if (body?.state === "queued" || !body) timer = setTimeout(poll, 1500);
    };
    void poll();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [job.jobId]);
  return (
    <div className="mt-4 flex items-start gap-3 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2.5 text-sm">
      <span
        className={`mt-1.5 size-2 shrink-0 rounded-full ${state === "queued" ? "animate-pulse bg-amber-500" : "bg-emerald-500"}`}
        aria-hidden
      />
      <div>
        <p className="font-medium text-navy">Sent to {prettyPrinter(job.printer)}</p>
        <p className="text-muted" aria-live="polite">
          {JOB_TEXT[state]} <span className="font-mono text-xs">({job.jobId})</span>
        </p>
      </div>
    </div>
  );
}

function ConfirmPrint({
  jobs,
  test,
  direct,
  onDone,
}: {
  jobs: { id: string; label: string }[];
  test: boolean;
  direct?: DirectJob;
  onDone: (printed: string[], failed: string[], cancelled: string[], note: string) => Promise<void>;
}) {
  const [ok, setOk] = useState(() => new Set(jobs.map((j) => j.id)));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setSaving(true);
    try {
      await fn();
    } finally {
      setSaving(false);
    }
  };
  const failed = jobs.filter((j) => !ok.has(j.id)).map((j) => j.id);
  return (
    <Modal open onClose={() => undefined} title={test ? "Did the test sticker print correctly?" : "Did the stickers print correctly?"}>
      {direct && <DirectJobStatus job={direct} />}
      <p className={`text-muted ${direct ? "mt-4" : ""}`}>
        {direct
          ? "A finished job does not guarantee a good label. "
          : "The browser cannot tell whether the printer actually produced a label. "}
        Check the printed {jobs.length === 1 ? "sticker" : "stickers"} and record the result.
      </p>
      {jobs.length > 1 && (
        <ul className="mt-4 max-h-56 divide-y divide-line overflow-auto rounded-md border border-line">
          {jobs.map((j) => (
            <li key={j.id}>
              <label className="flex items-center gap-3 px-3 py-2">
                <input
                  type="checkbox"
                  className="size-4 accent-brand-600"
                  checked={ok.has(j.id)}
                  onChange={(e) => {
                    const next = new Set(ok);
                    if (e.target.checked) next.add(j.id);
                    else next.delete(j.id);
                    setOk(next);
                  }}
                />
                <span className="truncate">{j.label}</span>
                <span className={`ml-auto text-xs ${ok.has(j.id) ? "text-muted" : "text-accent"}`}>
                  {ok.has(j.id) ? "Printed" : "Failed"}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {(failed.length > 0 || jobs.length === 1) && (
        <label className="mt-4 block">
          <span className="label">Note for failed prints (optional)</span>
          <input className="input" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. label jammed, misaligned" />
        </label>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          className="btn-ghost mr-auto text-muted"
          disabled={saving}
          onClick={() => run(() => onDone([], [], jobs.map((j) => j.id), note))}
        >
          Nothing was printed
        </button>
        {jobs.length === 1 ? (
          <>
            <button className="btn-danger" disabled={saving} onClick={() => run(() => onDone([], [jobs[0].id], [], note))}>
              Failed
            </button>
            <button className="btn-primary" disabled={saving} onClick={() => run(() => onDone([jobs[0].id], [], [], note))}>
              Printed correctly
            </button>
          </>
        ) : (
          <button
            className="btn-primary"
            disabled={saving}
            onClick={() => run(() => onDone([...ok], failed, [], note))}
          >
            Save result ({ok.size} printed{failed.length ? `, ${failed.length} failed` : ""})
          </button>
        )}
      </div>
    </Modal>
  );
}
