"use client";
import { useActionState, useState } from "react";
import { updateAttendeeAction, type EditState } from "@/app/admin/actions";
import type { RegistrationInput } from "@/lib/validation";
import { LIMITS } from "@/lib/validation";
import { useToast } from "@/components/toast";

export function EditAttendeeForm({
  attendeeId,
  initial,
  hasPhoto,
}: {
  attendeeId: string;
  initial: RegistrationInput;
  hasPhoto: boolean;
}) {
  const [photoAction, setPhotoAction] = useState<"keep" | "replace" | "remove">("keep");
  const toast = useToast();
  const [state, action, pending] = useActionState<EditState, FormData>(async (prev, form) => {
    const result = await updateAttendeeAction(attendeeId, prev, form);
    if (result.ok) {
      setPhotoAction("keep");
      toast("Changes saved");
    }
    return result;
  }, {});
  const saved = Boolean(state.ok) && !pending;
  const v = state.values ?? initial;
  const e = state.errors ?? {};

  const field = (name: keyof RegistrationInput, label: string, max: number, type = "text") => (
    <div>
      <label htmlFor={`edit-${name}`} className="label">{label}</label>
      <input
        id={`edit-${name}`}
        name={name}
        type={type}
        className="input"
        defaultValue={v[name]}
        key={`${name}-${v[name]}`}
        maxLength={max}
        aria-invalid={Boolean(e[name])}
      />
      {e[name] && <p className="error-text">{e[name]}</p>}
    </div>
  );

  return (
    <form action={action} className="space-y-4">
      {field("givenName", "Given name", LIMITS.name)}
      {field("surname", "Surname", LIMITS.name)}
      {field("email", "Email", LIMITS.email, "email")}
      {field("organisation", "Company or university", LIMITS.organisation)}
      <div>
        <span className="label">Photo</span>
        <input type="hidden" name="photoAction" value={photoAction} />
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <select className="input w-auto" value={photoAction} onChange={(ev) => setPhotoAction(ev.target.value as typeof photoAction)}>
            <option value="keep">{hasPhoto ? "Keep current photo" : "No photo"}</option>
            <option value="replace">{hasPhoto ? "Replace photo" : "Add photo"}</option>
            {hasPhoto && <option value="remove">Remove photo</option>}
          </select>
        </div>
        {photoAction === "replace" && (
          <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block text-sm" />
        )}
        {e.photo && <p className="error-text">{e.photo}</p>}
        <p className="hint">JPEG, PNG or WebP up to 2 MB.</p>
      </div>
      {e.form && <p className="error-text text-sm">{e.form}</p>}
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
        {saved && <span className="text-sm text-emerald-700">Saved</span>}
      </div>
    </form>
  );
}
