import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/data";
import { formatEventDate, istDateString } from "@/lib/dates";
import { NewEventForm } from "./event-forms";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Events</h1>
          <p className="mt-1 max-w-prose text-sm text-muted">
            Create an event, then scan passports to check attendees in. The newest event is at the top.
          </p>
        </div>
        <Link href="/admin/scan" className="btn-primary">Scan passports</Link>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-paper" />}>
          <EventList />
        </Suspense>
        <aside className="rounded-xl border border-line p-5">
          <h2 className="text-sm font-semibold">New event</h2>
          <Suspense fallback={<div className="mt-4 h-44 animate-pulse rounded-lg bg-paper" />}>
            <NewEvent />
          </Suspense>
        </aside>
      </div>
    </div>
  );
}

async function NewEvent() {
  await requireAdmin();
  return <NewEventForm today={istDateString()} />;
}

async function EventList() {
  const { repo } = await requireAdmin();
  const events = await repo.listEvents();
  if (!events.length) {
    return (
      <div className="rounded-xl border border-dashed border-line px-6 py-16 text-center text-sm text-muted">
        <p className="font-medium text-navy">No events yet</p>
        <p className="mt-1">Create your first event, then scan passports at the venue.</p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-line rounded-xl border border-line">
      {events.map((e, i) => (
        <li key={e.id}>
          <Link href={`/admin/events/${e.id}`} className="flex items-center gap-3 px-4 py-3.5 sm:gap-4 transition-colors hover:bg-paper">
            <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100">
              <span className="text-[10px] leading-none font-semibold uppercase">{formatEventDate(e.eventDate).split(" ")[1]}</span>
              <span className="text-base leading-tight font-semibold tabular-nums">{e.eventDate.slice(8, 10)}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {e.name}
                {i === 0 && <span className="badge ml-2 bg-brand-600 align-middle text-white">Latest</span>}
              </p>
              <p className="text-xs text-muted">{formatEventDate(e.eventDate)}</p>
            </div>
            <span className="shrink-0 text-sm whitespace-nowrap text-muted tabular-nums">
              {e.attendeeCount} {e.attendeeCount === 1 ? "attendee" : "attendees"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
