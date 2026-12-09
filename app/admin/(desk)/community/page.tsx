import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/data";
import { KIND_LABEL, CONTRIBUTION_KINDS } from "@/lib/contributions";
import type { LeaderRow } from "@/lib/data/types";
import { DeleteContributionButton } from "./delete-contribution";

export const metadata: Metadata = { title: "Community" };

const SHORT = { blog: "blog", video: "video", linkedin: "LinkedIn", twitter: "X", other: "other" } as const;

export default function CommunityPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Community</h1>
        <p className="mt-1 text-sm text-muted">Who shows up the most and who shares the most. Contributions are added by attendees at /contribute.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Community />
      </Suspense>
    </div>
  );
}

function Board({ title, rows, metric, empty }: { title: string; rows: LeaderRow[]; metric: (r: LeaderRow) => React.ReactNode; empty: string }) {
  return (
    <section className="card overflow-hidden">
      <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted">{empty}</p>
      ) : (
        <ol className="divide-y divide-line">
          {rows.map((r, i) => (
            <li key={r.attendeeId} className="flex items-center gap-3 px-4 py-2.5">
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${i < 3 ? "bg-brand-600 text-white" : "bg-paper text-muted"}`}>{i + 1}</span>
              <Link href={`/admin/attendees/${r.attendeeId}`} className="min-w-0 flex-1 hover:underline">
                <span className="block truncate text-sm font-medium">{r.name}</span>
                <span className="block font-mono text-xs text-muted">{r.passportNumber}</span>
              </Link>
              <span className="shrink-0 text-right text-sm">{metric(r)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

async function Community() {
  const { repo } = await requireAdmin();
  const s = await repo.communityStats();
  const contributors = s.people
    .filter((p) => p.contributions > 0)
    .sort((a, b) => b.contributions - a.contributions || b.events - a.events || a.name.localeCompare(b.name))
    .slice(0, 25);
  const attendees = s.people
    .filter((p) => p.events > 0)
    .sort((a, b) => b.events - a.events || b.contributions - a.contributions || a.name.localeCompare(b.name))
    .slice(0, 25);
  const tiles = [
    ["Contributions", s.totals.contributions],
    ["Contributors", s.totals.contributors],
    ["Check-ins", s.totals.checkIns],
    ["Events", s.totals.events],
  ] as const;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([k, v]) => (
          <div key={k} className="card p-4">
            <p className="text-xs text-muted">{k}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Board
          title="Top contributors"
          rows={contributors}
          empty="No contributions yet."
          metric={(r) => (
            <>
              <span className="font-semibold tabular-nums">{r.contributions}</span>
              <span className="block text-xs text-muted">
                {CONTRIBUTION_KINDS.filter((k) => r.byKind[k.id]).map((k) => `${r.byKind[k.id]} ${SHORT[k.id]}`).join(" · ")}
              </span>
            </>
          )}
        />
        <Board
          title="Most events attended"
          rows={attendees}
          empty="No check-ins yet. Scan passports at an event to record attendance."
          metric={(r) => (
            <>
              <span className="font-semibold tabular-nums">{r.events}</span>
              <span className="block text-xs text-muted">{r.events === 1 ? "event" : "events"}</span>
            </>
          )}
        />
      </div>
      <section className="card overflow-hidden">
        <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">Latest contributions</h2>
        {s.recent.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted">Nothing shared yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {s.recent.slice(0, 100).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{KIND_LABEL[c.kind]}</span>
                <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="order-last min-w-0 basis-full truncate text-brand-700 hover:underline sm:order-none sm:basis-0 sm:flex-1">
                  {c.url.replace(/^https?:\/\/(www\.)?/, "")}
                </a>
                <Link href={`/admin/attendees/${c.attendeeId}`} className="mr-auto text-muted hover:underline sm:mr-0">{c.name}</Link>
                <span className="text-xs text-muted tabular-nums">{new Date(c.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                <DeleteContributionButton id={c.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
