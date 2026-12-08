"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { issuePassportsAction } from "@/app/admin/actions";
import { usePrinter } from "@/components/print/printer-provider";
import { PrintModeToggle, usePrintMode } from "@/components/print/use-print-mode";
import { StickerView } from "@/components/sticker-view";
import { useToast } from "@/components/toast";
import type { PassportStatus } from "@/lib/data/types";
import type { StickerData, StoredTemplate } from "@/lib/sticker/types";

export function StickerPanel({
  template,
  data,
  photoUrl,
  passportId,
  status,
  printedCount,
}: {
  template: StoredTemplate;
  data: StickerData;
  photoUrl: string | null;
  passportId: string;
  status: PassportStatus;
  printedCount: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const printer = usePrinter();
  const [mode, setMode] = usePrintMode();
  const [issuing, startIssue] = useTransition();

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Sticker preview</h2>
        <PrintModeToggle mode={mode} onChange={setMode} />
      </div>
      <div className="rounded-lg border border-line bg-paper p-6">
        <StickerView
          template={template}
          data={data}
          mode={mode}
          photoUrl={photoUrl}
          idPrefix="detail"
          className="mx-auto w-full max-w-[640px] bg-white shadow-[0_1px_3px_rgba(24,33,63,0.12)]"
        />
      </div>
      <p className="mt-2 text-xs text-muted">
        {template.widthMm} × {template.heightMm} mm · {template.version ? `template v${template.version}` : "default template"}
        {status === "pending" && " · Date of issue is filled in when the passport is issued."}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {status === "pending" ? (
          <button
            className="btn-primary"
            disabled={issuing}
            onClick={() => startIssue(async () => { await issuePassportsAction([passportId]); toast("Passport issued"); router.refresh(); })}
          >
            {issuing ? "Issuing…" : "Issue passport"}
          </button>
        ) : (
          <button className="btn-primary" disabled={printer.busy} onClick={() => printer.print({ passportIds: [passportId], mode })}>
            {printedCount > 0 ? "Reprint sticker" : "Print sticker"}
          </button>
        )}
        <button className="btn-secondary" disabled={printer.busy} onClick={() => printer.downloadPdf({ passportIds: [passportId], mode })}>
          Download PDF
        </button>
      </div>
    </div>
  );
}
