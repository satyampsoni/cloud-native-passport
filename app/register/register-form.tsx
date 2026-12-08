"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { registerAction, type RegisterState } from "./actions";
import { LIMITS, validateRegistration, type FieldErrors, type RegistrationInput } from "@/lib/validation";
import { StickerView } from "@/components/sticker-view";
import { istDateString } from "@/lib/dates";
import type { StickerData, StickerTemplate } from "@/lib/sticker/types";

/** Loaded once, in the background, while the attendee fills in the form. */
let templateRequest: Promise<StickerTemplate | null> | null = null;
function loadTemplate(): Promise<StickerTemplate | null> {
  templateRequest ??= fetch("/api/template")
    .then((r) => (r.ok ? (r.json() as Promise<{ template: StickerTemplate }>) : null))
    .then((b) => b?.template ?? null)
    .catch(() => {
      templateRequest = null; // retry next time
      return null;
    });
  return templateRequest;
}

function PassportPreview({ values, photoUrl }: { values: RegistrationInput; photoUrl: string | null }) {
  const [template, setTemplate] = useState<StickerTemplate | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    loadTemplate().then((t) => live && setTemplate(t));
    return () => {
      live = false;
    };
  }, []);
  if (template === null) return null; // preview unavailable: the details list below still shows everything
  const data: StickerData = {
    type: "P",
    // The real number is assigned when the registration is saved.
    passportNumber: "DELK8S······",
    placeOfIssue: "New Delhi",
    surname: values.surname,
    givenName: values.givenName,
    membership: "Community Member",
    issueDate: istDateString(),
  };
  return (
    <figure className="enter">
      <div className="overflow-hidden rounded-xl shadow-[0_12px_32px_-14px_rgba(0,94,189,0.45)] ring-1 ring-line">
        {template ? (
          <StickerView template={template} data={data} mode="full" photoUrl={photoUrl} idPrefix="reg-preview" className="w-full" />
        ) : (
          <div className="aspect-[75/45] w-full animate-pulse bg-brand-50" aria-label="Loading preview" />
        )}
      </div>
      <figcaption className="mt-2 text-center text-xs leading-relaxed text-muted">
        Preview · your passport number is assigned when you register
      </figcaption>
    </figure>
  );
}

const MAX_SOURCE_BYTES = 25 * 1024 * 1024;

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> {
  // createImageBitmap honours EXIF orientation; some browsers reject the options object, so retry without it.
  for (const attempt of [() => createImageBitmap(file, { imageOrientation: "from-image" }), () => createImageBitmap(file)]) {
    try {
      const bmp = await attempt();
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {}
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/** Downscale and re-encode on the device: phone photos are often 5–10 MB; the upload limit is 2 MB. */
async function preparePhoto(file: File): Promise<Blob> {
  if (file.size > MAX_SOURCE_BYTES) throw new Error("That image is too large (max 25 MB).");
  let decoded;
  try {
    decoded = await decode(file);
  } catch {
    // Browser can't decode it (e.g. HEIC outside Safari). Send as-is if the server can accept it.
    if (ACCEPTED.includes(file.type) && file.size <= 2 * 1024 * 1024) return file;
    throw new Error("This photo format isn't supported. Please choose a JPEG or PNG.");
  }
  const max = 900;
  const scale = Math.min(1, max / Math.max(decoded.width, decoded.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(decoded.width * scale));
  canvas.height = Math.max(1, Math.round(decoded.height * scale));
  canvas.getContext("2d")!.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
  decoded.close?.();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("Could not read that image.");
  return blob;
}

const empty: RegistrationInput = { givenName: "", surname: "", email: "", organisation: "" };

export function RegisterForm() {
  const [state, formAction, pending] = useActionState<RegisterState, FormData>(registerAction, { status: "idle" });
  const [step, setStep] = useState<"edit" | "review">("edit");
  const [values, setValues] = useState<RegistrationInput>(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  useEffect(() => {
    void loadTemplate();
  }, []);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "error") {
      setErrors(state.errors);
      setStep("edit");
    }
    topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [state]);

  const set = (k: keyof RegistrationInput) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  if (state.status === "created") {
    return (
      <div ref={topRef} className="card p-6" role="status">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Registered</p>
        <p className="mt-2 text-xl font-semibold break-words">{state.name}</p>
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm">
          <div>
            <dt className="text-xs text-muted">Passport no.</dt>
            <dd className="mt-1 font-mono text-[15px] font-semibold tracking-wide text-brand-600">{state.passportNumber}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Status</dt>
            <dd className="mt-1 font-medium">Awaiting issue</dd>
          </div>
        </dl>
        <p className="mt-5 text-sm leading-relaxed text-muted">
          Head to the passport desk and share your passport number. We&apos;ll print your sticker there.
        </p>
        {!state.photoSaved && photo && (
          <p className="mt-3 text-sm text-accent">Your photo couldn&apos;t be saved. The desk can add it for you.</p>
        )}
      </div>
    );
  }

  if (state.status === "duplicate") {
    return (
      <div ref={topRef} className="card p-6" role="status">
        <p className="text-lg font-semibold">You&apos;re already registered</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          A passport has already been requested with this email address. Visit the passport desk and the team will
          find your registration.
        </p>
      </div>
    );
  }

  const onReview = (e: React.FormEvent) => {
    e.preventDefault();
    const { data, errors: errs } = validateRegistration({ ...values });
    setValues(data);
    setErrors(errs);
    if (Object.keys(errs).length === 0) {
      setStep("review");
      topRef.current?.scrollIntoView({ block: "start" });
    }
  };

  const onSubmit = () => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(values)) fd.set(k, v);
    if (photo) fd.set("photo", new File([photo.blob], "photo", { type: photo.blob.type || "image/jpeg" }));
    startTransition(() => formAction(fd));
  };

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    setPhotoBusy(true);
    setErrors((er) => ({ ...er, photo: undefined }));
    try {
      const blob = await preparePhoto(file);
      setPhoto((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { blob, url: URL.createObjectURL(blob) };
      });
    } catch (err) {
      setErrors((er) => ({ ...er, photo: err instanceof Error ? err.message : "Could not read that image." }));
    } finally {
      setPhotoBusy(false);
    }
  };

  if (step === "review") {
    const rows: [string, string][] = [
      ["Given name", values.givenName],
      ["Surname", values.surname || "—"],
      ["Email", values.email],
      ["Company or university", values.organisation || "—"],
    ];
    return (
      <div ref={topRef}>
        <h2 className="text-base font-semibold">Your passport</h2>
        <p className="mt-1 mb-4 text-sm text-muted">This is how your sticker will look. Names are printed exactly as written.</p>
        <PassportPreview values={values} photoUrl={photo?.url ?? null} />
        <div className="card mt-4 flex gap-4 p-4">
          <div className="flex h-[92px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded border border-line bg-paper text-[10px] tracking-widest text-muted uppercase">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photo ? <img src={photo.url} alt="Your photo" className="size-full object-cover" /> : "No photo"}
          </div>
          <dl className="min-w-0 flex-1 space-y-2.5 text-sm">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="font-medium break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        {state.status === "error" && state.errors.form && <p className="error-text mt-3 text-sm">{state.errors.form}</p>}
        <div className="mt-6 grid grid-cols-[auto_1fr] gap-3">
          <button type="button" className="btn-secondary h-12 px-5" disabled={pending} onClick={() => setStep("edit")}>
            Edit
          </button>
          <button type="button" className="btn-primary h-12 text-[15px]" disabled={pending} onClick={onSubmit}>
            {pending ? "Registering…" : "Register passport"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onReview} noValidate className="space-y-5">
      <div ref={topRef} />
      {errors.form && <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-accent">{errors.form}</p>}
      <Field id="givenName" label="Given name" error={errors.givenName}>
        <input id="givenName" className="input" autoComplete="given-name" maxLength={LIMITS.name} value={values.givenName} onChange={set("givenName")} aria-invalid={Boolean(errors.givenName)} required />
      </Field>
      <Field id="surname" label="Surname" hint="Leave empty if you use a single name." error={errors.surname}>
        <input id="surname" className="input" autoComplete="family-name" maxLength={LIMITS.name} value={values.surname} onChange={set("surname")} aria-invalid={Boolean(errors.surname)} />
      </Field>
      <Field id="email" label="Email address" error={errors.email}>
        <input id="email" type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="input" autoComplete="email" placeholder="name@example.com" maxLength={LIMITS.email} value={values.email} onChange={set("email")} aria-invalid={Boolean(errors.email)} required />
      </Field>
      <Field id="organisation" label="Company or university" optional error={errors.organisation}>
        <input id="organisation" className="input" autoComplete="organization" maxLength={LIMITS.organisation} value={values.organisation} onChange={set("organisation")} aria-invalid={Boolean(errors.organisation)} />
      </Field>

      <div>
        <span className="label">
          Photo <span className="font-normal text-muted">(optional)</span>
        </span>
        {photo ? (
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt="Selected photo" className="h-[92px] w-[72px] rounded border border-line object-cover" />
            <div className="flex flex-col gap-2">
              <label className="btn-secondary btn-sm cursor-pointer">
                Change photo
                <input type="file" accept="image/*" className="sr-only" onChange={onPhoto} />
              </label>
              <button type="button" className="btn-ghost btn-sm text-muted" onClick={() => setPhoto(null)}>Remove</button>
            </div>
          </div>
        ) : (
          // A native <label> opens the picker directly (camera or gallery on phones), with no scripted click.
          <label
            className={`flex h-24 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-line bg-paper/60 text-sm text-navy hover:border-brand-500/60 hover:bg-brand-50 focus-within:border-brand-500 ${photoBusy ? "pointer-events-none opacity-60" : ""}`}
          >
            <span className="font-medium">{photoBusy ? "Processing…" : "Add a photo"}</span>
            <span className="text-xs text-muted">Take a selfie or choose from your gallery</span>
            <input type="file" accept="image/*" className="sr-only" onChange={onPhoto} disabled={photoBusy} />
          </label>
        )}
        {errors.photo && <p className="error-text" role="alert">{errors.photo}</p>}
      </div>

      <button type="submit" className="btn-primary h-12 w-full text-[15px]" disabled={photoBusy}>
        Review details
      </button>
    </form>
  );
}

function Field({
  id,
  label,
  hint,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {error ? <p className="error-text">{error}</p> : hint ? <p className="hint">{hint}</p> : null}
    </div>
  );
}
