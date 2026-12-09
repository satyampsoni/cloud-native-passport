import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/data";
import { fullName, stickerDataFromRow } from "@/lib/data/types";
import { formatDateTimeIST, formatIssueDate } from "@/lib/dates";
import { PassportBadge } from "@/components/status-badge";
import { PrintHistoryTable } from "../../prints/print-history-table";
import { EditAttendeeForm } from "./edit-form";
import { StickerPanel } from "./sticker-panel";
import { DeleteAttendeesButton } from "@/components/delete-attendees";
import { AttendeeEvents } from "./attendee-events";

export const metadata: Metadata = { title: "Attendee" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function AttendeePage({ params }: PageProps<"/admin/attendees/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-paper" />}>
      <Attendee params={params} />
    </Suspense>
  );
}

async function Attendee({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { repo } = await requireAdmin();
  const row = await repo.getByAttendee(id);
  if (!row) notFound();
  const [template, jobs, attended, events] = await Promise.all([
    repo.getTemplate(),
    repo.listPrintJobs({ passportId: row.passportId, limit: 50 }),
    repo.eventsForAttendee(row.attendeeId),
    repo.listEvents(),
  ]);
  const photoUrl = row.hasPhoto ? `/api/photos/${row.attendeeId}?v=${encodeURIComponent(row.updatedAt)}` : null;

  return (
    <div>
      <Link href="/admin" className="text-sm text-muted hover:text-navy">← Desk</Link>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-2xl font-semibold tracking-tight break-words">{fullName(row)}</h1>
        <span className="font-mono text-sm tracking-wide text-brand-600">{row.passportNumber}</span>
        <PassportBadge status={row.status} />
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <StickerPanel
            template={template}
            data={stickerDataFromRow(row)}
            photoUrl={photoUrl}
            passportId={row.passportId}
            status={row.status}
            printedCount={row.printedCount}
          />
          <h2 className="mt-12 mb-3 text-sm font-semibold">Print history</h2>
          <PrintHistoryTable jobs={jobs} compact />
        </div>

        <aside className="space-y-8">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-lg border border-line p-5 text-sm">
            <div><dt className="text-xs text-muted">Registered</dt><dd className="mt-0.5 tabular-nums">{formatDateTimeIST(row.createdAt)}</dd></div>
            <div><dt className="text-xs text-muted">Issued</dt><dd className="mt-0.5 tabular-nums">{row.issuedAt ? formatDateTimeIST(row.issuedAt) : "—"}</dd></div>
            <div><dt className="text-xs text-muted">Date of issue (IST)</dt><dd className="mt-0.5 tabular-nums">{formatIssueDate(row.issueDate)}</dd></div>
            <div><dt className="text-xs text-muted">Membership</dt><dd className="mt-0.5">{row.membership}</dd></div>
            <div><dt className="text-xs text-muted">Home project</dt><dd className="mt-0.5">{row.membership}</dd></div>
            <div><dt className="text-xs text-muted">Place of issue</dt><dd className="mt-0.5">{row.placeOfIssue}</dd></div>
          </dl>
          <AttendeeEvents attendeeId={row.attendeeId} attended={attended} events={events} />
          <div>
            <h2 className="mb-3 text-sm font-semibold">Attendee details</h2>
            <EditAttendeeForm
              attendeeId={row.attendeeId}
              hasPhoto={row.hasPhoto}
              initial={{ givenName: row.givenName, surname: row.surname, email: row.email, organisation: row.organisation ?? "", homeProject: row.membership }}
            />
          </div>
          <div className="rounded-xl border border-accent/25 p-5">
            <h2 className="text-sm font-semibold">Delete attendee</h2>
            <p className="mt-1 text-sm text-muted">Removes the registration, passport, print history and photo permanently.</p>
            <div className="mt-4">
              <DeleteAttendeesButton
                targets={[{ attendeeId: row.attendeeId, name: fullName(row), passportNumber: row.passportNumber }]}
                label="Delete attendee"
                redirectTo="/admin"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
