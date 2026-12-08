"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createEventAction, deleteEventAction, removeFromEventAction } from "@/app/admin/actions";
import { Modal } from "@/components/modal";
import { Spinner } from "@/components/spinner";
import { useToast } from "@/components/toast";
import { EVENT_NAME_MAX } from "@/lib/validation";

export function NewEventForm({ today }: { today: string }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [date, setDate] = useState(today);
  const [errors, setErrors] = useState<{ name?: string; eventDate?: string }>({});
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await createEventAction({ name, eventDate: date });
          if (!res.ok) return setErrors(res.errors);
          setErrors({});
          setName("");
          toast(`Event created: ${res.event.name}`);
          router.refresh();
        });
      }}
    >
      <div>
        <label htmlFor="ev-name" className="label">Event name</label>
        <input id="ev-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={EVENT_NAME_MAX} placeholder="Cloud Native New Delhi Meetup" aria-invalid={Boolean(errors.name)} />
        {errors.name && <p className="error-text">{errors.name}</p>}
      </div>
      <div>
        <label htmlFor="ev-date" className="label">Date</label>
        <input id="ev-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.eventDate)} />
        {errors.eventDate && <p className="error-text">{errors.eventDate}</p>}
      </div>
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? <span className="inline-flex items-center gap-2"><Spinner /> Creating…</span> : "Create event"}
      </button>
    </form>
  );
}

export function DeleteEventButton({ eventId, name, count }: { eventId: string; name: string; count: number }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className="btn-ghost btn-sm text-accent" onClick={() => setOpen(true)}>Delete event</button>
      <Modal open={open} onClose={() => !pending && setOpen(false)} title="Delete this event?">
        <p className="text-muted">
          <span className="font-medium text-navy">{name}</span> will be removed from {count} {count === 1 ? "attendee's" : "attendees'"} records. This
          can&apos;t be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-secondary btn-sm" onClick={() => setOpen(false)} disabled={pending}>Cancel</button>
          <button
            className="btn-danger btn-sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await deleteEventAction(eventId);
                setOpen(false);
                if (!res.ok) return toast("Could not delete the event.", "error");
                toast("Event deleted");
                router.push("/admin/events");
                router.refresh();
              })
            }
          >
            Delete permanently
          </button>
        </div>
      </Modal>
    </>
  );
}

export function RemoveFromEventButton({ attendeeId, eventId, label = "Remove" }: { attendeeId: string; eventId: string; label?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn-ghost btn-sm text-muted hover:text-accent"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await removeFromEventAction(attendeeId, eventId);
          toast(res.ok ? "Removed from event" : "Could not remove.", res.ok ? "success" : "error");
          router.refresh();
        })
      }
    >
      {pending ? <Spinner className="size-3.5" /> : label}
    </button>
  );
}
