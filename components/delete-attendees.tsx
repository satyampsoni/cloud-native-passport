"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteAttendeesAction } from "@/app/admin/actions";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";

interface Target {
  attendeeId: string;
  name: string;
  passportNumber: string;
}

/**
 * Delete button with a confirmation dialog. Deleting is permanent: it removes the
 * registration, passport, print history and photo. Passport numbers are never reused.
 */
export function DeleteAttendeesButton({
  targets,
  label,
  className = "btn-danger",
  redirectTo,
  onDeleted,
}: {
  targets: Target[];
  label?: string;
  className?: string;
  /** Where to go afterwards (e.g. back to the desk from a detail page). */
  redirectTo?: string;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const n = targets.length;
  const one = n === 1 ? targets[0] : null;

  const confirm = () =>
    start(async () => {
      setError(null);
      const res = await deleteAttendeesAction(targets.map((t) => t.attendeeId));
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setOpen(false);
      toast(res.deleted === 1 ? "Attendee deleted" : `${res.deleted} attendees deleted`);
      onDeleted?.();
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    });

  return (
    <>
      <button type="button" className={className} disabled={n === 0} onClick={() => setOpen(true)}>
        {label ?? (n === 1 ? "Delete" : `Delete ${n}`)}
      </button>
      <Modal open={open} onClose={() => !pending && setOpen(false)} title={one ? "Delete this attendee?" : `Delete ${n} attendees?`}>
        {one ? (
          <p className="text-muted">
            <span className="font-medium text-navy">{one.name}</span>{" "}
            <span className="font-mono text-xs">({one.passportNumber})</span> will be removed permanently.
          </p>
        ) : (
          <ul className="max-h-40 divide-y divide-line overflow-auto rounded-md border border-line">
            {targets.map((t) => (
              <li key={t.attendeeId} className="flex justify-between gap-3 px-3 py-1.5">
                <span className="truncate">{t.name}</span>
                <span className="shrink-0 font-mono text-xs text-muted">{t.passportNumber}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-muted">
          This deletes the registration, passport, print history and photo. It can&apos;t be undone, and the passport
          number won&apos;t be reused.
        </p>
        {error && <p className="error-text mt-3" role="alert">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" disabled={pending} onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button type="button" className="btn-danger" disabled={pending} onClick={confirm}>
            {pending ? "Deleting…" : one ? "Delete permanently" : `Delete ${n} permanently`}
          </button>
        </div>
      </Modal>
    </>
  );
}
