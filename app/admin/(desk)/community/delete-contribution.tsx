"use client";
import { useTransition } from "react";
import { deleteContributionAction } from "@/app/admin/actions";

/** Removes a link that doesn't qualify (spam, not about a meetup, someone else's post). */
export function DeleteContributionButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn-ghost btn-sm text-muted hover:text-accent"
      disabled={pending}
      onClick={() => {
        if (confirm("Remove this link? It will no longer count.")) start(() => deleteContributionAction(id));
      }}
    >
      {pending ? "Removing…" : "Remove"}
    </button>
  );
}
