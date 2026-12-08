"use client";
import { createPortal } from "react-dom";
import { startTransition, useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Spinner } from "@/components/spinner";
import { registerAction, type RegisterState } from "./actions";
import { LIMITS, validateRegistration, type FieldErrors, type RegistrationInput } from "@/lib/validation";
import { StickerView } from "@/components/sticker-view";
import { warmBackground } from "@/lib/sticker/preview";
import { DEFAULT_TEMPLATE } from "@/lib/sticker/default-template";
import { istDateString } from "@/lib/dates";
import type { StickerData, StickerTemplate } from "@/lib/sticker/types";

/** Loaded once, in the background, while the attendee fills in the form. */
let templateRequest: Promise<StickerTemplate | null> | null = null;
function loadTemplate(): Promise<StickerTemplate | null> {
  templateRequest ??= fetch("/api/template")
    .then((r) => (r.ok ? (r.json() as Promise<{ template: StickerTemplate }>) : null))
    .then((b) => {
      if (b?.template) warmBackground(b.template.background.src);
      return b?.template ?? null;
    })
    .catch(() => {
      templateRequest = null; // retry next time
      return null;
    });
  return templateRequest;
}

function PassportPreview({
  values,
  photoUrl,
  passportNumber,
  caption = "Preview · your passport number is assigned when you register",
}: {
  values: RegistrationInput;
  photoUrl: string | null;
  passportNumber?: string;
  caption?: string | null;
}) {
  const [template, setTemplate] = useState<StickerTemplate | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    loadTemplate().then((t) => live && setTemplate(t));
    return () => {
      live = false;
    };
  }, []);
  if (template === null) return null; // preview unavailable: the details list below still shows everything
  // Until the live layout arrives, draw the shipped default so the preview never waits on the network.
  const layout = template ?? DEFAULT_TEMPLATE;
  const data: StickerData = {
    type: "P",
    // The real number is assigned when the registration is saved.
    passportNumber: passportNumber ?? "DELK8S······",
    placeOfIssue: "New Delhi",
    surname: values.surname,
    givenName: values.givenName,
    membership: "Community Member",
    issueDate: istDateString(),
  };
  return (
    <figure className="enter">
      <div className="overflow-hidden rounded-xl shadow-[0_12px_32px_-14px_rgba(0,94,189,0.45)] ring-1 ring-line">
        <StickerView template={layout} data={data} mode="full" photoUrl={photoUrl} idPrefix="reg-preview" className="w-full" />
      </div>
      {caption && <figcaption className="mt-2 text-center text-xs leading-relaxed text-muted">{caption}</figcaption>}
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

// What the attendee typed survives a reload or an accidental back-swipe (this tab only; photos are not kept).
const DRAFT_KEY = "passport.registerDraft";
function readDraft(): RegistrationInput {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null");
    if (d && typeof d === "object") return { ...empty, ...Object.fromEntries(Object.entries(d).filter(([k, v]) => k in empty && typeof v === "string")) };
  } catch {}
  return empty;
}
function writeDraft(v: RegistrationInput | null) {
  try {
    if (v && Object.values(v).some((x) => x.trim())) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(v));
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {}
}

const STEPS = ["Details", "Preview", "Done"] as const;
function Steps({ current }: { current: 0 | 1 | 2 }) {
  return (
    <>
    <div className="mb-5 sm:hidden" aria-hidden>
      <div className="flex items-baseline justify-between text-xs font-medium">
        <span className="text-brand-700">Step {current + 1} of 3</span>
        <span className="text-muted">{STEPS[current]}</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1 rounded-full transition-colors duration-300 ${i <= current ? "bg-brand-600" : "bg-line"}`} />
        ))}
      </div>
    </div>
    <ol className="mb-6 hidden items-center gap-2 text-xs font-medium sm:flex" aria-label="Registration progress">
      {STEPS.map((label, i) => (
        <li key={label} className="flex flex-1 items-center gap-2" aria-current={i === current ? "step" : undefined}>
          <span
            className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] transition-colors duration-300 ${
              i < current ? "bg-brand-600 text-white" : i === current ? "bg-brand-600 text-white ring-4 ring-brand-100" : "bg-paper text-muted ring-1 ring-line"
            }`}
          >
            {i < current ? "✓" : i + 1}
          </span>
          <span className={i <= current ? "text-navy" : "text-muted"}>{label}</span>
          {i < STEPS.length - 1 && (
            <span className={`h-px flex-1 transition-colors duration-300 ${i < current ? "bg-brand-500" : "bg-line"}`} aria-hidden />
          )}
        </li>
      ))}
    </ol>
    </>
  );
}

const PHONE = "(max-width: 639px)";
const subscribePhone = (cb: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * The step's main buttons: pinned above the home bar on phones, inline on larger screens.
 * On phones it is portalled to <body>, because the animated step around it would otherwise
 * become the containing block and the bar would float mid-page.
 */
function ActionBar({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const phone = useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);
  const bar = (
    <div
      className={`action-bar mt-6 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:mt-0 max-sm:border-t max-sm:border-line max-sm:bg-white/95 max-sm:px-5 max-sm:pt-3 max-sm:pb-[calc(env(safe-area-inset-bottom)+0.75rem)] max-sm:backdrop-blur ${className}`}
    >
      {children}
    </div>
  );
  return phone ? createPortal(bar, document.body) : bar;
}

/** The attendee's own passport, kept on this device so reopening the page shows it again. */
const MINE_KEY = "passport.mine";
type Mine = { passportNumber: string; givenName: string; surname: string };
function readMine(): Mine | null {
  try {
    const m = JSON.parse(localStorage.getItem(MINE_KEY) ?? "null");
    if (m && typeof m.passportNumber === "string" && /^DELK8S\d{6}$/.test(m.passportNumber))
      return { passportNumber: m.passportNumber, givenName: String(m.givenName ?? ""), surname: String(m.surname ?? "") };
  } catch {}
  return null;
}
function writeMine(m: Mine | null) {
  try {
    if (m) localStorage.setItem(MINE_KEY, JSON.stringify(m));
    else localStorage.removeItem(MINE_KEY);
  } catch {}
}

function Done({
  passportNumber,
  givenName,
  surname,
  photoUrl,
  photoFailed,
  onReset,
  returning,
}: Mine & { photoUrl: string | null; photoFailed: boolean; onReset: () => void; returning?: boolean }) {
  const [copied, setCopied] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (!returning) navigator.vibrate?.(30);
  }, [returning]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(passportNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };
  return (
    <div ref={top} role="status">
      <Steps current={2} />
      <div className="enter text-center">
        <span className="pop mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path className="draw" d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <p className="mt-4 text-xl font-semibold">{returning ? `Your passport, ${givenName}` : <>You&apos;re registered, {givenName}!</>}</p>
        <p className="mt-1 text-sm text-muted">Show this screen at the passport desk to collect your sticker.</p>
      </div>
      <div className="enter enter-1 mt-6 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-center">
        <p className="text-xs font-medium tracking-wide text-brand-700 uppercase">Your passport number</p>
        <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.12em] text-navy">{passportNumber}</p>
        <button type="button" onClick={copy} className="btn-ghost btn-sm mt-1 text-brand-700">
          {copied ? "Copied" : "Copy number"}
        </button>
      </div>
      <div className="enter enter-2 mt-6">
        <PassportPreview
          values={{ givenName, surname, email: "", organisation: "" }}
          photoUrl={photoUrl}
          passportNumber={passportNumber}
          caption="Your sticker is printed when the desk issues your passport"
        />
      </div>
      {photoFailed && <p className="mt-4 text-center text-sm text-accent">Your photo couldn&apos;t be saved. The desk can add it for you.</p>}
      <button type="button" className="btn-secondary mt-6 h-12 w-full" onClick={onReset}>
        Register another person
      </button>
    </div>
  );
}

const noop = () => () => {};

export function RegisterForm() {
  const [round, setRound] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  // Remount once after hydration so the saved draft can be restored without a hydration mismatch.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const mine = useSyncExternalStore(noop, () => localStorage.getItem(MINE_KEY), () => null);
  const saved = hydrated && !dismissed && mine ? readMine() : null;
  if (saved)
    return (
      <Done
        {...saved}
        photoUrl={null}
        photoFailed={false}
        returning
        onReset={() => {
          writeMine(null);
          writeDraft(null);
          setDismissed(true);
          setRound((r) => r + 1);
        }}
      />
    );
  return (
    <RegisterFlow
      key={`${round}-${hydrated}`}
      persist={hydrated}
      initial={hydrated && round === 0 ? readDraft() : empty}
      onReset={() => {
        writeDraft(null);
        writeMine(null);
        setDismissed(true);
        setRound((r) => r + 1);
      }}
    />
  );
}

function RegisterFlow({ initial, onReset, persist }: { initial: RegistrationInput; onReset: () => void; persist: boolean }) {
  const [state, formAction, pending] = useActionState<RegisterState, FormData>(registerAction, { status: "idle" });
  const [step, setStep] = useState<"edit" | "review">("edit");
  const [values, setValues] = useState<RegistrationInput>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  useEffect(() => {
    void loadTemplate();
  }, []);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!persist) return; // the pre-hydration render must not overwrite the saved draft
    if (state.status === "created") writeMine({ passportNumber: state.passportNumber, givenName: values.givenName, surname: values.surname });
    if (state.status === "created" || state.status === "duplicate") writeDraft(null);
    else writeDraft(values);
  }, [values, state, persist]);

  useEffect(() => {
    if (state.status === "error") {
      setErrors(state.errors);
      setStep("edit");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [state]);

  const set = (k: keyof RegistrationInput) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };
  // Check a field as soon as the attendee leaves it (only once something is typed).
  const check = (k: keyof RegistrationInput) => () => {
    if (!values[k].trim()) return;
    const { errors: errs } = validateRegistration({ ...values });
    setErrors((er) => ({ ...er, [k]: errs[k] }));
  };

  if (state.status === "created") {
    return (
      <Done
        passportNumber={state.passportNumber}
        givenName={values.givenName || state.name}
        surname={values.surname}
        photoUrl={photo?.url ?? null}
        photoFailed={!state.photoSaved && Boolean(photo)}
        onReset={onReset}
      />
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
        <button type="button" className="btn-secondary mt-5 h-11 w-full" onClick={onReset}>
          Start over
        </button>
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
      window.scrollTo({ top: 0 });
      (document.activeElement as HTMLElement | null)?.blur(); // close the keyboard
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
      <div ref={topRef} className="step-in">
        <Steps current={1} />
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
        <ActionBar className="grid grid-cols-[auto_1fr] gap-3">
          <button type="button" className="btn-secondary h-12 px-5" disabled={pending} onClick={() => { setStep("edit"); window.scrollTo({ top: 0 }); }}>
            Edit
          </button>
          <button type="button" className="btn-primary h-12 text-[15px]" disabled={pending} onClick={onSubmit}>
            {pending ? (
              <span className="inline-flex items-center gap-2">
                <Spinner /> Registering…
              </span>
            ) : (
              "Register passport"
            )}
          </button>
        </ActionBar>
      </div>
    );
  }

  return (
    <form
      id="register-details"
      method="post"
      onSubmit={onReview}
      noValidate
      className="step-in space-y-5"
      onKeyDown={(e) => {
        // The keyboard's "Next" key moves to the next field instead of submitting early.
        const el = e.target as HTMLElement;
        if (e.key !== "Enter" || el.tagName !== "INPUT" || (el as HTMLInputElement).type === "file") return;
        const fields = [...e.currentTarget.querySelectorAll<HTMLInputElement>("input.input")];
        const i = fields.indexOf(el as HTMLInputElement);
        if (i >= 0 && i < fields.length - 1) {
          e.preventDefault();
          fields[i + 1].focus();
        } else if (i === fields.length - 1) {
          e.preventDefault();
          el.blur();
        }
      }}
    >
      <div ref={topRef} />
      <Steps current={0} />
      {errors.form && <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-accent">{errors.form}</p>}
      <Field id="givenName" label="Given name" error={errors.givenName}>
        <input id="givenName" className="input" autoComplete="given-name" maxLength={LIMITS.name} value={values.givenName} onChange={set("givenName")} onBlur={check("givenName")} enterKeyHint="next" aria-invalid={Boolean(errors.givenName)} required />
      </Field>
      <Field id="surname" label="Surname" hint="Leave empty if you use a single name." error={errors.surname}>
        <input id="surname" className="input" autoComplete="family-name" maxLength={LIMITS.name} value={values.surname} onChange={set("surname")} onBlur={check("surname")} enterKeyHint="next" aria-invalid={Boolean(errors.surname)} />
      </Field>
      <Field id="email" label="Email address" error={errors.email}>
        <input id="email" type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="input" autoComplete="email" placeholder="name@example.com" maxLength={LIMITS.email} value={values.email} onChange={set("email")} onBlur={check("email")} enterKeyHint="next" aria-invalid={Boolean(errors.email)} required />
      </Field>
      <Field id="organisation" label="Company or university" optional error={errors.organisation}>
        <input id="organisation" className="input" autoComplete="organization" maxLength={LIMITS.organisation} value={values.organisation} onChange={set("organisation")} onBlur={check("organisation")} enterKeyHint="done" aria-invalid={Boolean(errors.organisation)} />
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

      <ActionBar>
        <button type="submit" form="register-details" className="btn-primary h-12 w-full text-[15px]" disabled={photoBusy}>
          Review details
        </button>
      </ActionBar>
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
