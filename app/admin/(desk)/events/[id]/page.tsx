import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/data";
import { formatDateTimeIST, formatEventDate } from "@/lib/dates";
import { DeleteEventButton, RemoveFromEventButton } from "../event-forms";

export const metadata: Metadata = { title: "Event" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EventPage({ params }: PageProps<"/admin/events/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-paper" />}>
      <Event params={params} />
    </Suspense>
  );
}

async function Event({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { repo } = await requireAdmin();
  const event = await repo.getEvent(id);
  if (!event) notFound();
  const people = await repo.eventAttendees(id);
  return (
    <div>
      <Link href="/admin/events" className="text-sm text-muted hover:text-navy">← Events</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight break-words">{event.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {formatEventDate(event.eventDate)} · {event.attendeeCount} {event.attendeeCount === 1 ? "attendee" : "attendees"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <DeleteEventButton eventId={event.id} name={event.name} count={event.attendeeCount} />
          <Link href="/admin/scan" className="btn-primary">Scan passports</Link>
        </div>
      </div>
      <div className="mt-6">
        {people.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line px-6 py-14 text-center text-sm text-muted">
            <p className="font-medium text-navy">Nobody checked in yet</p>
            <p className="mt-1">Scan passports to add attendees to this event.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line text-sm">
            {people.map((p) => (
              <li key={p.attendeeId} className="flex items-center gap-3 px-4 py-2.5">
                <Link href={`/admin/attendees/${p.attendeeId}`} className="min-w-0 flex-1 truncate font-medium hover:text-brand-700">
                  {[p.givenName, p.surname].filter(Boolean).join(" ")}
                </Link>
                <span className="font-mono text-xs text-muted">{p.passportNumber}</span>
                <span className="hidden w-32 text-right text-xs text-muted tabular-nums sm:block">{formatDateTimeIST(p.addedAt)}</span>
                <RemoveFromEventButton attendeeId={p.attendeeId} eventId={event.id} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
