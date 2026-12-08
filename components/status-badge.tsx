import type { PassportStatus, PrintStatus } from "@/lib/data/types";

export function PassportBadge({ status }: { status: PassportStatus }) {
  return status === "issued" ? (
    <span className="badge bg-brand-600 text-white">Issued</span>
  ) : (
    <span className="badge bg-paper text-muted ring-1 ring-line">Pending</span>
  );
}

const PRINT_STYLE: Record<PrintStatus, string> = {
  submitted: "text-amber-700",
  printed: "text-emerald-700",
  failed: "text-accent",
  cancelled: "text-muted",
};
const PRINT_LABEL: Record<PrintStatus, string> = {
  submitted: "Awaiting confirmation",
  printed: "Printed",
  failed: "Failed",
  cancelled: "Cancelled",
};

export function PrintStatusText({ status }: { status: PrintStatus | null }) {
  if (!status) return <span className="text-muted/60">—</span>;
  return <span className={`text-[13px] font-medium ${PRINT_STYLE[status]}`}>{PRINT_LABEL[status]}</span>;
}
