"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addToEventAction } from "@/app/admin/actions";
import { RemoveFromEventButton } from "../../events/event-forms";
import { useToast } from "@/components/toast";
import { formatEventDate } from "@/lib/dates";
import type { AttendedEvent, EventRow } from "@/lib/data/types";

export function AttendeeEvents({ attendeeId, attended, events }: { attendeeId: string; attended: AttendedEvent[]; events: EventRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const options = events.filter((e) => !attended.some((a) => a.id === e.id));
  const [eventId, setEventId] = useState(options[0]?.id ?? "");
  const [pending, start] = useTransition();
  const chosen = options.find((e) => e.id === eventId) ?? options[0];
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold">Events attended ({attended.length})</h2>
      {attended.length > 0 && (
        <ul className="mb-3 divide-y divide-line rounded-lg border border-line text-sm">
          {attended.map((e) => (
            <li key={e.id} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
              <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
              <span className="shrink-0 text-xs text-muted tabular-nums">{formatEventDate(e.eventDate)}</span>
              <RemoveFromEventButton attendeeId={attendeeId} eventId={e.id} />
            </li>
          ))}
        </ul>
      )}
      {options.length > 0 ? (
        <div className="flex gap-2">
          <select className="input h-9 min-w-0 flex-1 text-sm" value={chosen?.id ?? ""} onChange={(e) => setEventId(e.target.value)} aria-label="Event">
            {options.map((e) => (
              <option key={e.id} value={e.id}>{e.name} · {formatEventDate(e.eventDate)}</option>
            ))}
          </select>
          <button
            className="btn-secondary btn-sm shrink-0"
            disabled={pending || !chosen}
            onClick={() =>
              start(async () => {
                const res = await addToEventAction(attendeeId, chosen!.id);
                toast(res.result === "added" ? `Added to ${chosen!.name}` : res.result === "already" ? "Already added" : "Event not found", res.result === "not-found" ? "error" : "success");
                router.refresh();
              })
            }
          >
            Add to event
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted">{events.length ? "Added to every event." : "No events yet."}</p>
      )}
    </div>
  );
}
