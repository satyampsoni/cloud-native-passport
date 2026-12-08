"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { confirmPrintAction } from "@/app/admin/actions";
import { PrintStatusText } from "@/components/status-badge";
import { formatDateTimeIST } from "@/lib/dates";
import type { PrintJobRow } from "@/lib/data/types";

export function PrintHistoryTable({ jobs, compact }: { jobs: PrintJobRow[]; compact?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const mark = (id: string, status: "printed" | "failed" | "cancelled") =>
    start(async () => {
      await confirmPrintAction({ jobIds: [id], status });
      router.refresh();
    });

  if (jobs.length === 0) return <p className="rounded-lg border border-dashed border-line px-4 py-8 text-center text-sm text-muted">No print jobs yet.</p>;

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-paper/70 text-xs text-muted">
          <tr>
            <th className="py-2.5 pr-4 pl-4 font-medium">Submitted</th>
            {!compact && <th className="py-2.5 pr-4 font-medium">Attendee</th>}
            <th className="py-2.5 pr-4 font-medium">Mode</th>
            <th className="py-2.5 pr-4 font-medium">Status</th>
            <th className="py-2.5 pr-4 font-medium">Confirmed</th>
            <th className="py-2.5 pr-4 font-medium">Note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {jobs.map((j) => (
            <tr key={j.id}>
              <td className="py-2.5 pr-4 pl-4 whitespace-nowrap tabular-nums text-muted">{formatDateTimeIST(j.createdAt)}</td>
              {!compact && (
                <td className="max-w-[260px] py-2.5 pr-4">
                  {j.isTest ? (
                    <span className="text-muted">Test print</span>
                  ) : (
                    <span className="block truncate">
                      <span className="font-mono text-[13px] tracking-wide">{j.passportNumber}</span>{" "}
                      <span className="text-muted">{j.attendeeName}</span>
                    </span>
                  )}
                </td>
              )}
              <td className="py-2.5 pr-4 whitespace-nowrap">
                {j.mode === "full" ? "Full sticker" : "Variable data"}
                {j.isReprint && <span className="ml-1.5 text-xs text-muted">reprint</span>}
              </td>
              <td className="py-2.5 pr-4 whitespace-nowrap">
                {j.status === "submitted" ? (
                  <span className="flex items-center gap-1.5">
                    <PrintStatusText status="submitted" />
                    <button className="btn-secondary btn-sm h-6 px-2 text-xs" disabled={pending} onClick={() => mark(j.id, "printed")}>Printed</button>
                    <button className="btn-danger btn-sm h-6 px-2 text-xs" disabled={pending} onClick={() => mark(j.id, "failed")}>Failed</button>
                    <button className="btn-ghost btn-sm h-6 px-2 text-xs text-muted" disabled={pending} onClick={() => mark(j.id, "cancelled")}>Cancel</button>
                  </span>
                ) : (
                  <PrintStatusText status={j.status} />
                )}
              </td>
              <td className="py-2.5 pr-4 whitespace-nowrap tabular-nums text-muted">{j.confirmedAt ? formatDateTimeIST(j.confirmedAt) : "—"}</td>
              <td className="max-w-[220px] truncate py-2.5 pr-4 text-muted" title={j.note ?? undefined}>{j.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!compact && jobs.length >= 300 && (
        <p className="border-t border-line px-4 py-2 text-xs text-muted">Showing the latest 300 jobs. <Link href="/api/admin/export" className="underline">Export CSV</Link> for attendee records.</p>
      )}
    </div>
  );
}
