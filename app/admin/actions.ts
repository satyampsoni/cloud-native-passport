"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/data";
import { fullName, stickerDataFromRow, type CreatePrintJobsResult, type PrintStatus } from "@/lib/data/types";
import { BACKGROUND_MAX_BYTES, checkPhoto, pngSize } from "@/lib/images";
import { SAMPLE_STICKERS } from "@/lib/sticker/render";
import type { PrintMode, StickerData, StickerTemplate, StoredTemplate } from "@/lib/sticker/types";
import { normaliseTemplate } from "@/lib/sticker/validate";
import { isDemoMode } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";
import { endLocalSession } from "@/lib/local-auth";
import { validateEvent, validateRegistration, type FieldErrors } from "@/lib/validation";
import { parsePassportScan } from "@/lib/sticker/qr";
import type { AddToEventResult, AttendedEvent, EventRow, PassportStatus } from "@/lib/data/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BATCH = 200;

function ids(value: unknown): string[] {
  if (!Array.isArray(value)) throw new Error("Invalid selection.");
  const out = [...new Set(value.filter((v): v is string => typeof v === "string" && UUID.test(v)))];
  if (out.length !== value.length || out.length > MAX_BATCH) throw new Error("Invalid selection.");
  return out;
}
const mode = (v: unknown): PrintMode => (v === "variable" ? "variable" : "full");

export interface StickerPayload {
  passportId: string | null;
  attendeeId: string | null;
  label: string;
  data: StickerData;
  photoUrl: string | null;
}

export interface PrintPayload {
  template: StoredTemplate;
  stickers: StickerPayload[];
}

function photoUrl(attendeeId: string, hasPhoto: boolean, updatedAt: string) {
  return hasPhoto ? `/api/photos/${attendeeId}?v=${encodeURIComponent(updatedAt)}` : null;
}

async function payloadFor(passportIds: string[]): Promise<PrintPayload> {
  const { repo } = await requireAdmin();
  const [template, rows] = await Promise.all([repo.getTemplate(), repo.getByPassports(passportIds)]);
  const order = new Map(passportIds.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a.passportId) ?? 0) - (order.get(b.passportId) ?? 0));
  return {
    template,
    stickers: rows.map((r) => ({
      passportId: r.passportId,
      attendeeId: r.attendeeId,
      label: `${r.passportNumber} · ${fullName(r)}`,
      data: stickerDataFromRow(r),
      photoUrl: photoUrl(r.attendeeId, r.hasPhoto, r.updatedAt),
    })),
  };
}

/** Sticker data for previews and PDF downloads. Does not record a print job. */
export async function getStickerPayloadAction(passportIds: string[]): Promise<PrintPayload> {
  return payloadFor(ids(passportIds));
}

export async function issuePassportsAction(passportIds: string[]): Promise<{ issued: number }> {
  const { repo } = await requireAdmin();
  const issued = await repo.issue(ids(passportIds));
  revalidatePath("/admin", "layout");
  return { issued };
}

export type StartPrintResult =
  | { ok: true; jobs: { id: string; passportId: string | null }[]; payload: PrintPayload }
  | Exclude<CreatePrintJobsResult, { ok: true }>;

/**
 * Records print jobs (status "submitted") before the browser dialog opens. The request id
 * makes retries idempotent; an existing unconfirmed job for the same passport blocks a
 * second submission unless `supersede` is set by an explicit operator decision.
 */
export async function startPrintAction(input: {
  passportIds: string[];
  mode: PrintMode;
  requestId: string;
  supersede?: boolean;
  test?: boolean;
}): Promise<StartPrintResult> {
  const { repo } = await requireAdmin();
  if (typeof input.requestId !== "string" || !UUID.test(input.requestId)) throw new Error("Invalid request.");
  const passportIds = input.test ? [] : ids(input.passportIds);
  if (!input.test && passportIds.length === 0) throw new Error("Select at least one passport.");
  const template = await repo.getTemplate();
  const result = await repo.createPrintJobs({
    passportIds,
    mode: mode(input.mode),
    requestId: input.requestId,
    isTest: Boolean(input.test),
    supersede: Boolean(input.supersede),
    templateVersion: template.version,
  });
  if (!result.ok) return result;
  revalidatePath("/admin", "layout");
  const payload: PrintPayload = input.test
    ? {
        template,
        stickers: [
          { passportId: null, attendeeId: null, label: "Test print", data: SAMPLE_STICKERS.standard.data, photoUrl: "/sample-photo.svg" },
        ],
      }
    : await payloadFor(passportIds);
  return { ok: true, jobs: result.jobs, payload };
}

export async function confirmPrintAction(input: {
  jobIds: string[];
  status: Exclude<PrintStatus, "submitted">;
  note?: string;
}): Promise<{ updated: number }> {
  const { repo } = await requireAdmin();
  if (!["printed", "failed", "cancelled"].includes(input.status)) throw new Error("Invalid status.");
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 500) || null : null;
  const updated = await repo.confirmPrintJobs(ids(input.jobIds), input.status, note);
  revalidatePath("/admin", "layout");
  return { updated };
}

export interface EditState {
  ok?: boolean;
  errors?: FieldErrors;
  values?: Record<string, string>;
}

/** Permanently deletes attendees (registration, passport, print history and photo). */
export async function deleteAttendeesAction(attendeeIds: string[]): Promise<{ deleted: number } | { error: string }> {
  const { repo } = await requireAdmin();
  const ids = [...new Set(attendeeIds)];
  if (!ids.length || ids.length > 500 || !ids.every((id) => typeof id === "string" && UUID.test(id)))
    return { error: "Nothing valid to delete." };
  try {
    const deleted = await repo.deleteAttendees(ids);
    revalidatePath("/admin", "layout");
    return { deleted };
  } catch (e) {
    console.error("[delete]", e);
    return { error: "Could not delete. Please try again." };
  }
}

export async function updateAttendeeAction(attendeeId: string, _prev: EditState, form: FormData): Promise<EditState> {
  const { repo } = await requireAdmin();
  if (!UUID.test(attendeeId)) return { errors: { form: "Unknown attendee." } };
  const raw = Object.fromEntries(["givenName", "surname", "email", "organisation", "homeProject"].map((k) => [k, form.get(k)]));
  const values = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === "string" ? v : ""]));
  const { data, errors } = validateRegistration(raw, { requireProject: true });

  const photoAction = form.get("photoAction");
  let photo = null;
  if (photoAction === "replace") {
    const check = await checkPhoto(form.get("photo") as File | null);
    if (!check) errors.photo = "Choose a photo to upload.";
    else if (!check.ok) errors.photo = check.error;
    else photo = { bytes: check.bytes, type: check.type };
  }
  if (Object.keys(errors).length) return { errors, values };

  const res = await repo.updateAttendee(attendeeId, data);
  if (!res.ok) {
    return res.error === "duplicate-email"
      ? { errors: { email: "Another attendee is already registered with this email." }, values }
      : { errors: { form: "Attendee not found." }, values };
  }
  if (photoAction === "replace" && photo) await repo.setPhoto(attendeeId, photo);
  if (photoAction === "remove") await repo.setPhoto(attendeeId, null);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function saveTemplateAction(template: StickerTemplate): Promise<{ ok: true; template: StoredTemplate } | { ok: false; error: string }> {
  const { repo } = await requireAdmin();
  try {
    const saved = await repo.saveTemplate(normaliseTemplate(template));
    revalidatePath("/admin", "layout");
    return { ok: true, template: saved };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the template." };
  }
}

export async function uploadBackgroundAction(
  form: FormData,
  expected: { widthMm: number; heightMm: number },
): Promise<{ ok: true; url: string; pixelWidth: number; pixelHeight: number } | { ok: false; error: string }> {
  const { repo } = await requireAdmin();
  const file = form.get("background");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a PNG file." };
  if (file.size > BACKGROUND_MAX_BYTES) return { ok: false, error: "The background must be 4 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const size = pngSize(bytes);
  if (!size) return { ok: false, error: "The background must be a PNG image." };
  const ratio = size.width / size.height;
  const target = expected.widthMm / expected.heightMm;
  if (Math.abs(ratio - target) / target > 0.02) {
    return {
      ok: false,
      error: `The image is ${size.width}×${size.height} px (ratio ${ratio.toFixed(3)}); the sticker needs ${target.toFixed(3)} (${expected.widthMm}×${expected.heightMm} mm).`,
    };
  }
  if (size.width < 886) return { ok: false, error: "Use at least 886×531 px (300 DPI at 75×45 mm)." };
  const url = await repo.uploadBackground(bytes);
  return { ok: true, url, pixelWidth: size.width, pixelHeight: size.height };
}

export async function signOutAction() {
  if (isDemoMode) await endLocalSession();
  else {
    const db = await createSessionClient();
    await db.auth.signOut();
  }
  redirect("/admin/login");
}


// ---------------------------------------------------------------------------
// Events and check-in (scan a passport QR, add the holder to an event)
// ---------------------------------------------------------------------------
export interface ScannedAttendee {
  attendeeId: string;
  givenName: string;
  surname: string;
  passportNumber: string;
  status: PassportStatus;
  email: string;
  organisation: string | null;
  photoUrl: string | null;
  events: AttendedEvent[];
}

/** Resolves a scanned QR (or typed passport number) to the attendee and the events they attended. */
export async function lookupPassportAction(scanned: string): Promise<{ ok: true; attendee: ScannedAttendee } | { ok: false; error: string }> {
  const { repo } = await requireAdmin();
  const scan = typeof scanned === "string" ? parsePassportScan(scanned.slice(0, 300)) : null;
  if (!scan) return { ok: false, error: "That isn't a Community Passport QR code." };
  const row = scan.kind === "code" ? await repo.getByQrCode(scan.code) : await repo.getByPassportNumber(scan.number);
  if (!row) return { ok: false, error: scan.kind === "code" ? "This passport QR code isn't recognised." : `No passport found for ${scan.number}.` };
  return {
    ok: true,
    attendee: {
      attendeeId: row.attendeeId,
      givenName: row.givenName,
      surname: row.surname,
      passportNumber: row.passportNumber,
      status: row.status,
      email: row.email,
      organisation: row.organisation,
      photoUrl: row.hasPhoto ? `/api/photos/${row.attendeeId}?v=${encodeURIComponent(row.updatedAt)}` : null,
      events: await repo.eventsForAttendee(row.attendeeId),
    },
  };
}

export async function addToEventAction(
  attendeeId: string,
  eventId: string,
): Promise<{ result: AddToEventResult; events: AttendedEvent[] }> {
  const { repo } = await requireAdmin();
  if (!UUID.test(attendeeId) || !UUID.test(eventId)) return { result: "not-found", events: [] };
  const result = await repo.addToEvent(attendeeId, eventId);
  revalidatePath("/admin", "layout");
  return { result, events: await repo.eventsForAttendee(attendeeId) };
}

export async function removeFromEventAction(attendeeId: string, eventId: string): Promise<{ ok: boolean }> {
  const { repo } = await requireAdmin();
  if (!UUID.test(attendeeId) || !UUID.test(eventId)) return { ok: false };
  const ok = await repo.removeFromEvent(attendeeId, eventId);
  revalidatePath("/admin", "layout");
  return { ok };
}

export async function createEventAction(input: { name: unknown; eventDate: unknown }): Promise<
  { ok: true; event: EventRow } | { ok: false; errors: { name?: string; eventDate?: string } }
> {
  const { repo } = await requireAdmin();
  const { data, errors } = validateEvent({ name: input?.name, eventDate: input?.eventDate });
  if (errors.name || errors.eventDate) return { ok: false, errors };
  const event = await repo.createEvent(data);
  revalidatePath("/admin", "layout");
  return { ok: true, event };
}

export async function deleteEventAction(eventId: string): Promise<{ ok: boolean }> {
  const { repo } = await requireAdmin();
  if (!UUID.test(eventId)) return { ok: false };
  const ok = await repo.deleteEvent(eventId);
  revalidatePath("/admin", "layout");
  return { ok };
}

/** Removes a contribution that doesn't qualify. */
export async function deleteContributionAction(id: string): Promise<void> {
  const { repo } = await requireAdmin();
  if (!UUID.test(id)) return;
  await repo.deleteContribution(id);
  revalidatePath("/admin/community");
}
