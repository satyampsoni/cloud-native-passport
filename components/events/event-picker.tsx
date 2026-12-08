"use client";
import { useState, useTransition } from "react";
import { createEventAction } from "@/app/admin/actions";
import { Spinner } from "@/components/spinner";
import { useToast } from "@/components/toast";
import { formatEventDate } from "@/lib/dates";
import type { EventRow } from "@/lib/data/types";
import { EVENT_NAME_MAX } from "@/lib/validation";

/** Choose the event to check people into (newest first), or create one inline. */
export function EventPicker({
  events,
  value,
  onChange,
  onCreated,
  today,
}: {
  events: EventRow[];
  value: string | null;
  onChange: (id: string) => void;
  onCreated: (event: EventRow) => void;
  today: string;
}) {
  const [adding, setAdding] = useState(events.length === 0);
  const [name, setName] = useState("");
  const [date, setDate] = useState(today);
  const [errors, setErrors] = useState<{ name?: string; eventDate?: string }>({});
  const [pending, start] = useTransition();
  const toast = useToast();

  const create = () =>
    start(async () => {
      const res = await createEventAction({ name, eventDate: date });
      if (!res.ok) return setErrors(res.errors);
      setErrors({});
      setName("");
      setAdding(false);
      onCreated(res.event);
      toast(`Event created: ${res.event.name}`);
    });

  return (
    <div>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="event-picker" className="label">Event</label>
          <select
            id="event-picker"
            className="input"
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value)}
            disabled={events.length === 0}
          >
            {events.length === 0 && <option value="">No events yet</option>}
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} · {formatEventDate(e.eventDate)}
              </option>
            ))}
          </select>
        </div>
        {!adding && (
          <button type="button" className="btn-secondary h-10 shrink-0" onClick={() => setAdding(true)}>
            + New event
          </button>
        )}
      </div>
      {adding && (
        <form
          className="enter mt-3 rounded-xl border border-brand-200 bg-brand-50/40 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <div>
              <label htmlFor="new-event-name" className="label">Event name</label>
              <input
                id="new-event-name"
                className="input"
                value={name}
                maxLength={EVENT_NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder="Cloud Native New Delhi Meetup"
                autoFocus
                aria-invalid={Boolean(errors.name)}
              />
              {errors.name && <p className="error-text">{errors.name}</p>}
            </div>
            <div>
              <label htmlFor="new-event-date" className="label">Date</label>
              <input id="new-event-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.eventDate)} />
              {errors.eventDate && <p className="error-text">{errors.eventDate}</p>}
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            {events.length > 0 && (
              <button type="button" className="btn-ghost btn-sm text-muted" onClick={() => setAdding(false)} disabled={pending}>
                Cancel
              </button>
            )}
            <button className="btn-primary btn-sm" disabled={pending}>
              {pending ? <span className="inline-flex items-center gap-2"><Spinner className="size-3.5" /> Creating…</span> : "Create event"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
