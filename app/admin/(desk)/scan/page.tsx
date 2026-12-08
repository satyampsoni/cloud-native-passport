import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/data";
import { istDateString } from "@/lib/dates";
import { parsePassportScan } from "@/lib/sticker/qr";
import { ScanDesk } from "./scan-desk";

export const metadata: Metadata = { title: "Scan passports" };

export default function ScanPage({ searchParams }: PageProps<"/admin/scan">) {
  return (
    <Suspense fallback={<div className="h-[560px] animate-pulse rounded-2xl bg-paper" />}>
      <Scan searchParams={searchParams} />
    </Suspense>
  );
}

async function Scan({ searchParams }: { searchParams: PageProps<"/admin/scan">["searchParams"] }) {
  const { repo } = await requireAdmin();
  const sp = await searchParams;
  const p = Array.isArray(sp.p) ? sp.p[0] : sp.p;
  const events = await repo.listEvents();
  // Opened from a phone camera scan (/P/<number> redirects here): look that passport up straight away.
  return <ScanDesk events={events} today={istDateString()} initialScan={p && parsePassportScan(p)?.kind === "number" ? p : null} />;
}
