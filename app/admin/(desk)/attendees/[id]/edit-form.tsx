"use client";
import { useActionState, useState } from "react";
import { updateAttendeeAction, type EditState } from "@/app/admin/actions";
import type { RegistrationInput } from "@/lib/validation";
import { LIMITS } from "@/lib/validation";
import { useToast } from "@/components/toast";
import { preparePhoto } from "@/lib/halftone";
import { HOME_PROJECTS } from "@/lib/home-projects";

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
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Swap the chosen file for its halftone version before the form is submitted.
  const onPhoto = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const input = ev.currentTarget;
    const chosen = input.files?.[0];
    setPhotoError(null);
    if (!chosen) return;
    setPhotoBusy(true);
    try {
      const blob = await preparePhoto(chosen);
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "photo.png", { type: blob.type || "image/png" }));
      input.files = dt.files;
    } catch (err) {
      input.value = "";
      setPhotoError(err instanceof Error ? err.message : "Could not read that image.");
    } finally {
      setPhotoBusy(false);
    }
  };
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
        <label htmlFor="edit-homeProject" className="label">Project</label>
        <input
          id="edit-homeProject"
          name="homeProject"
          list="edit-project-suggestions"
          className="input"
          defaultValue={v.homeProject ?? ""}
          key={`homeProject-${v.homeProject}`}
          maxLength={LIMITS.project}
          aria-invalid={Boolean(e.homeProject)}
          required
        />
        <datalist id="edit-project-suggestions">
          {HOME_PROJECTS.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        {e.homeProject && <p className="error-text">{e.homeProject}</p>}
        <p className="hint">Printed on the passport.</p>
      </div>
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
          <input name="photo" type="file" accept="image/*" className="mt-2 block text-sm" onChange={onPhoto} disabled={photoBusy} />
        )}
        {(photoError ?? e.photo) && <p className="error-text">{photoError ?? e.photo}</p>}
        <p className="hint">{photoBusy ? "Converting to dots…" : "Converted to black dots on this device so it prints quickly."}</p>
      </div>
      {e.form && <p className="error-text text-sm">{e.form}</p>}
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending || photoBusy}>{pending ? "Saving…" : "Save changes"}</button>
        {saved && <span className="text-sm text-emerald-700">Saved</span>}
      </div>
    </form>
  );
}
