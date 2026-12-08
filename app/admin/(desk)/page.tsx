import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/data";
import type { PassportStatus } from "@/lib/data/types";
import { AttendeeTable } from "./attendee-table";

export const metadata: Metadata = { title: "Desk" };

type Search = { q?: string; status?: string };

export default function DeskPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<DeskSkeleton />}>
      <Desk searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}

async function Desk({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { repo } = await requireAdmin();
  const status: PassportStatus | "all" = sp.status === "pending" || sp.status === "issued" ? sp.status : "all";
  const q = (sp.q ?? "").slice(0, 100);
  const [stats, rows] = await Promise.all([repo.stats(), repo.listDirectory({ search: q, status, limit: 500 })]);

  const tiles: { label: string; value: number; tone?: "accent"; sub?: string }[] = [
    { label: "Registrations", value: stats.totalRegistrations },
    { label: "Pending passports", value: stats.pendingPassports },
    { label: "Issued passports", value: stats.issuedPassports },
    {
      label: "Print jobs submitted",
      value: stats.submittedPrintJobs,
      sub: stats.awaitingConfirmation ? `${stats.awaitingConfirmation} awaiting confirmation` : undefined,
    },
    { label: "Failed print jobs", value: stats.failedPrintJobs, tone: stats.failedPrintJobs ? "accent" : undefined },
  ];

  return (
    <>
      <section aria-label="Summary" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="bg-white px-4 py-3 first:col-span-2 first:bg-brand-50/60 sm:px-5 sm:py-4 sm:first:col-span-1">
            <div className="text-xs text-muted">{t.label}</div>
            <div className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${t.tone === "accent" ? "text-accent" : ""}`}>
              {t.value.toLocaleString("en-IN")}
            </div>
            {t.sub && <div className="mt-0.5 text-xs text-amber-700">{t.sub}</div>}
          </div>
        ))}
      </section>
      <AttendeeTable rows={rows} q={q} status={status} />
    </>
  );
}

function DeskSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-[86px] rounded-lg border border-line bg-paper" />
      <div className="mt-8 h-9 w-full rounded-md bg-paper sm:w-80" />
      <div className="mt-4 h-96 rounded-lg border border-line bg-paper/60" />
    </div>
  );
}
