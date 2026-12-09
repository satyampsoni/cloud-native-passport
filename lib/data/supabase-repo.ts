import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultStoredTemplate } from "@/lib/sticker/default-template";
import { normaliseTemplate } from "@/lib/sticker/validate";
import type { StickerTemplate, StoredTemplate } from "@/lib/sticker/types";
import type { RegistrationInput } from "@/lib/validation";
import { normaliseEmail } from "@/lib/validation";
import type { ContributionKind } from "@/lib/contributions";
import { buildCommunityStats } from "./community";
import type {
  AdminRepo,
  CreatePrintJobsResult,
  DirectoryRow,
  EventRow,
  PhotoUpload,
  PrintJobRow,
  PublicRepo,
  RegisterResult,
} from "./types";

const PHOTO_BUCKET = "attendee-photos";
const TEMPLATE_BUCKET = "templates";

type Row = Record<string, unknown>;

function fail(context: string, error: { message: string; code?: string } | null): never {
  console.error(`[supabase] ${context}:`, error?.code, error?.message);
  throw new Error(`Database error while trying to ${context}.`);
}

function toDirectoryRow(r: Row): DirectoryRow {
  return {
    attendeeId: r.attendee_id as string,
    passportId: r.passport_id as string,
    givenName: r.given_name as string,
    surname: (r.surname as string) ?? "",
    email: r.email as string,
    organisation: (r.organisation as string | null) ?? null,
    hasPhoto: Boolean(r.has_photo),
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
    passportNumber: r.passport_number as string,
    type: r.type as string,
    membership: r.membership as string,
    placeOfIssue: r.place_of_issue as string,
    status: r.status as DirectoryRow["status"],
    issueDate: (r.issue_date as string | null) ?? null,
    issuedAt: (r.issued_at as string | null) ?? null,
    lastPrintStatus: (r.last_print_status as DirectoryRow["lastPrintStatus"]) ?? null,
    lastPrintAt: (r.last_print_at as string | null) ?? null,
    printedCount: Number(r.printed_count ?? 0),
    qrCode: r.qr_code as string,
  };
}

/** Event tables not created yet (migration pending): treat as "no events" instead of failing the page. */
const missingTable = (e: { code?: string } | null) => e?.code === "42P01" || e?.code === "PGRST205";

const EVENT_COLS = "id, name, event_date, created_at, event_attendees(count)";

function toEventRow(r: Row): EventRow {
  const c = r.event_attendees as { count: number }[] | undefined;
  return { id: r.id as string, name: r.name as string, eventDate: r.event_date as string, createdAt: r.created_at as string, attendeeCount: Number(c?.[0]?.count ?? 0) };
}

/** Escape LIKE wildcards so user search text is matched literally. */
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => "\\" + c);

/** Public registration through the service-role client and the register_attendee() function. */
export function supabasePublicRepo(service: SupabaseClient): PublicRepo {
  return {
    getTemplate: () => supabaseAdminRepo(service).getTemplate(),
    async register(input: RegistrationInput, photo: PhotoUpload | null): Promise<RegisterResult> {
      const { data, error } = await service.rpc("register_attendee", {
        p_given_name: input.givenName,
        p_surname: input.surname,
        p_email: input.email,
        p_organisation: input.organisation,
      });
      if (error) fail("register attendee", error);
      const result = (data as Row[])[0];
      if (!result || result.result === "duplicate") return { result: "duplicate" };

      const attendeeId = result.attendee_id as string;
      const { data: pass, error: pe } = await service
        .from("passports")
        .update({ membership: input.homeProject })
        .eq("attendee_id", attendeeId)
        .select("qr_code")
        .single();
      if (pe) fail("load passport code", pe);
      let photoSaved = false;
      if (photo) {
        const path = `attendees/${attendeeId}/photo-${Date.now()}.${photo.type.ext}`;
        const up = await service.storage.from(PHOTO_BUCKET).upload(path, photo.bytes, {
          contentType: photo.type.mime,
          upsert: false,
        });
        if (!up.error) {
          const { error: e } = await service.from("attendees").update({ photo_path: path }).eq("id", attendeeId);
          photoSaved = !e;
        } else {
          console.error("[supabase] photo upload failed:", up.error.message);
        }
      }
      return {
        result: "created",
        passportNumber: result.passport_number as string,
        qrCode: pass.qr_code as string,
        givenName: input.givenName,
        surname: input.surname,
        photoSaved,
      };
    },

    async submitContributions(passportNumber, email, links) {
      const { data: who, error } = await service
        .from("attendee_directory")
        .select("attendee_id, given_name, email, status")
        .eq("passport_number", passportNumber)
        .maybeSingle();
      if (error) fail("look up passport", error);
      // Same answer whether the number or the email is wrong, so neither can be probed.
      if (!who || normaliseEmail(who.email as string) !== normaliseEmail(email)) return { result: "not-found" };
      if (who.status !== "issued") return { result: "not-issued" };
      const rows = links.map((l) => ({ attendee_id: who.attendee_id, kind: l.kind, url: l.url, url_key: l.key }));
      const { data, error: ie } = await service.from("contributions").upsert(rows, { onConflict: "url_key", ignoreDuplicates: true }).select("id");
      if (missingTable(ie)) return { result: "unavailable" };
      if (ie) fail("save contributions", ie);
      const added = data?.length ?? 0;
      return { result: "ok", added, duplicates: links.length - added, givenName: who.given_name as string };
    },
  };
}

/** Admin operations through the signed-in user's client: every query is subject to RLS. */
export function supabaseAdminRepo(db: SupabaseClient): AdminRepo {
  return {
    async stats() {
      const { data, error } = await db.from("dashboard_stats").select("*").single();
      if (error) fail("load statistics", error);
      return {
        totalRegistrations: data.total_registrations,
        pendingPassports: data.pending_passports,
        issuedPassports: data.issued_passports,
        submittedPrintJobs: data.submitted_print_jobs,
        awaitingConfirmation: data.awaiting_confirmation,
        failedPrintJobs: data.failed_print_jobs,
      };
    },

    async listDirectory({ search, status, limit = 500 }) {
      // PostgREST caps responses (1000 rows by default), so page through larger requests.
      const PAGE = 1000;
      const out: DirectoryRow[] = [];
      const term = search?.trim().toLowerCase();
      for (let from = 0; from < limit; from += PAGE) {
        let q = db
          .from("attendee_directory")
          .select("*")
          .order("created_at", { ascending: false })
          .order("passport_id")
          .range(from, Math.min(limit, from + PAGE) - 1);
        if (status && status !== "all") q = q.eq("status", status);
        if (term) q = q.ilike("search", `%${likeEscape(term)}%`);
        const { data, error } = await q;
        if (error) fail("load attendees", error);
        out.push(...(data as Row[]).map(toDirectoryRow));
        if (data.length < Math.min(PAGE, limit - from)) break;
      }
      return out;
    },

    async getByAttendee(attendeeId) {
      const { data, error } = await db.from("attendee_directory").select("*").eq("attendee_id", attendeeId).maybeSingle();
      if (error) fail("load attendee", error);
      return data ? toDirectoryRow(data) : null;
    },

    async getByPassports(ids) {
      if (!ids.length) return [];
      const { data, error } = await db.from("attendee_directory").select("*").in("passport_id", ids);
      if (error) fail("load passports", error);
      return (data as Row[]).map(toDirectoryRow);
    },

    async updateAttendee(attendeeId, patch) {
      const { data, error } = await db
        .from("attendees")
        .update({
          given_name: patch.givenName,
          surname: patch.surname,
          email: patch.email,
          email_normalized: normaliseEmail(patch.email),
          organisation: patch.organisation || null,
        })
        .eq("id", attendeeId)
        .select("id");
      if (error?.code === "23505") return { ok: false, error: "duplicate-email" };
      if (error) fail("update attendee", error);
      if (!data?.length) return { ok: false, error: "not-found" };
      if (patch.homeProject) {
        const { error: pe } = await db.from("passports").update({ membership: patch.homeProject }).eq("attendee_id", attendeeId);
        if (pe) fail("update home project", pe);
      }
      return { ok: true };
    },

    async setPhoto(attendeeId, photo) {
      const { data: current } = await db.from("attendees").select("photo_path").eq("id", attendeeId).single();
      let path: string | null = null;
      if (photo) {
        path = `attendees/${attendeeId}/photo-${Date.now()}.${photo.type.ext}`;
        const up = await db.storage.from(PHOTO_BUCKET).upload(path, photo.bytes, { contentType: photo.type.mime });
        if (up.error) fail("upload photo", up.error);
      }
      const { error } = await db.from("attendees").update({ photo_path: path }).eq("id", attendeeId);
      if (error) fail("update photo", error);
      if (current?.photo_path) await db.storage.from(PHOTO_BUCKET).remove([current.photo_path]);
    },

    async deleteAttendees(ids) {
      if (!ids.length) return 0;
      // Passports and print jobs are removed by ON DELETE CASCADE.
      const { data, error } = await db.from("attendees").delete().in("id", ids).select("id");
      if (error) fail("delete attendees", error);
      const deleted = (data ?? []).map((r) => r.id as string);
      // Remove every stored photo for these attendees (current and any left over).
      for (const id of deleted) {
        const folder = `attendees/${id}`;
        const { data: files } = await db.storage.from(PHOTO_BUCKET).list(folder, { limit: 100 });
        if (files?.length) {
          const { error: e } = await db.storage.from(PHOTO_BUCKET).remove(files.map((f) => `${folder}/${f.name}`));
          if (e) console.error("[supabase] photo cleanup failed:", e.message);
        }
      }
      return deleted.length;
    },

    async getPhoto(attendeeId) {
      const { data: a } = await db.from("attendees").select("photo_path").eq("id", attendeeId).maybeSingle();
      if (!a?.photo_path) return null;
      const { data, error } = await db.storage.from(PHOTO_BUCKET).download(a.photo_path);
      if (error || !data) return null;
      return { bytes: new Uint8Array(await data.arrayBuffer()), contentType: data.type || "image/jpeg" };
    },

    async issue(ids) {
      if (!ids.length) return 0;
      const { data, error } = await db.rpc("issue_passports", { p_ids: ids });
      if (error) fail("issue passports", error);
      return (data as Row[]).length;
    },

    async createPrintJobs(input): Promise<CreatePrintJobsResult> {
      const { data: auth } = await db.auth.getUser();
      const adminId = auth.user?.id;
      if (!adminId) throw new Error("Not signed in.");

      // Idempotency: the same click (request id) never creates jobs twice.
      const { data: existing, error: exErr } = await db
        .from("print_jobs")
        .select("id, passport_id")
        .eq("request_id", input.requestId);
      if (exErr) fail("check print jobs", exErr);
      if (existing?.length) return { ok: true, jobs: existing.map((j) => ({ id: j.id, passportId: j.passport_id })) };

      if (input.isTest) {
        const { data, error } = await db
          .from("print_jobs")
          .insert({ passport_id: null, mode: input.mode, is_test: true, request_id: input.requestId, template_version: input.templateVersion, admin_id: adminId })
          .select("id")
          .single();
        if (error) fail("record test print", error);
        return { ok: true, jobs: [{ id: data.id, passportId: null }] };
      }

      const { data: passports, error: pErr } = await db
        .from("passports")
        .select("id, passport_number, status")
        .in("id", input.passportIds);
      if (pErr) fail("load passports", pErr);
      const notIssued = passports.filter((p) => p.status !== "issued");
      if (notIssued.length) return { ok: false, reason: "not-issued", passportNumbers: notIssued.map((p) => p.passport_number) };

      const numberOf = new Map(passports.map((p) => [p.id as string, p.passport_number as string]));
      const findOpen = async () => {
        const { data, error } = await db
          .from("print_jobs")
          .select("id, passport_id, created_at")
          .in("passport_id", input.passportIds)
          .eq("status", "submitted");
        if (error) fail("check open print jobs", error);
        return data;
      };
      const open = await findOpen();
      if (open.length && !input.supersede) {
        return {
          ok: false,
          reason: "open-jobs",
          conflicts: open.map((j) => ({ passportId: j.passport_id, passportNumber: numberOf.get(j.passport_id) ?? "", createdAt: j.created_at })),
        };
      }
      if (open.length) {
        const { error } = await db
          .from("print_jobs")
          .update({ status: "cancelled", confirmed_at: new Date().toISOString(), note: "Superseded by a new print request" })
          .in("id", open.map((j) => j.id))
          .eq("status", "submitted");
        if (error) fail("cancel previous print jobs", error);
      }

      const { data: printed } = await db
        .from("print_jobs")
        .select("passport_id")
        .in("passport_id", input.passportIds)
        .eq("status", "printed");
      const reprinted = new Set((printed ?? []).map((p) => p.passport_id));

      const { data, error } = await db
        .from("print_jobs")
        .insert(
          passports.map((p) => ({
            passport_id: p.id,
            mode: input.mode,
            request_id: input.requestId,
            template_version: input.templateVersion,
            is_reprint: reprinted.has(p.id),
            admin_id: adminId,
          })),
        )
        .select("id, passport_id");
      if (error?.code === "23505") {
        // Another desk submitted the same passport at the same moment.
        const again = await findOpen();
        return {
          ok: false,
          reason: "open-jobs",
          conflicts: again.map((j) => ({ passportId: j.passport_id, passportNumber: numberOf.get(j.passport_id) ?? "", createdAt: j.created_at })),
        };
      }
      if (error) fail("record print jobs", error);
      return { ok: true, jobs: data.map((j) => ({ id: j.id, passportId: j.passport_id })) };
    },

    async confirmPrintJobs(jobIds, status, note) {
      if (!jobIds.length) return 0;
      const { data, error } = await db
        .from("print_jobs")
        .update({ status, note, confirmed_at: new Date().toISOString() })
        .in("id", jobIds)
        .eq("status", "submitted")
        .select("id");
      if (error) fail("confirm print jobs", error);
      return data.length;
    },

    async listPrintJobs({ passportId, limit = 200 }) {
      let q = db
        .from("print_jobs")
        .select("*, passports(passport_number, attendees(given_name, surname))")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (passportId) q = q.eq("passport_id", passportId);
      const { data, error } = await q;
      if (error) fail("load print history", error);
      return (data as Row[]).map((j): PrintJobRow => {
        const p = j.passports as { passport_number: string; attendees: { given_name: string; surname: string } | null } | null;
        return {
          id: j.id as string,
          passportId: (j.passport_id as string | null) ?? null,
          passportNumber: p?.passport_number ?? null,
          attendeeName: p?.attendees ? [p.attendees.given_name, p.attendees.surname].filter(Boolean).join(" ") : null,
          mode: j.mode as PrintJobRow["mode"],
          status: j.status as PrintJobRow["status"],
          isTest: Boolean(j.is_test),
          isReprint: Boolean(j.is_reprint),
          templateVersion: Number(j.template_version),
          note: (j.note as string | null) ?? null,
          createdAt: j.created_at as string,
          confirmedAt: (j.confirmed_at as string | null) ?? null,
        };
      });
    },

    async getTemplate(): Promise<StoredTemplate> {
      const { data, error } = await db.from("templates").select("*").eq("is_active", true).maybeSingle();
      if (error) fail("load template", error);
      if (!data) return defaultStoredTemplate();
      return fromTemplateRow(data);
    },

    async saveTemplate(template: StickerTemplate) {
      const t = normaliseTemplate(template);
      const { photo, codeMask, qr, fields, dpi, background } = t;
      const { data, error } = await db.rpc("save_template", {
        p_name: t.name,
        p_background_path: background.src,
        p_width_mm: t.widthMm,
        p_height_mm: t.heightMm,
        p_config: { dpi, photo, codeMask, qr, fields, background: { pixelWidth: background.pixelWidth, pixelHeight: background.pixelHeight } },
        p_offset_x: t.printOffset.xMm,
        p_offset_y: t.printOffset.yMm,
      });
      if (error) fail("save template", error);
      return fromTemplateRow(data as Row);
    },

    async getByQrCode(qrCode) {
      const { data, error } = await db.from("attendee_directory").select("*").eq("qr_code", qrCode).maybeSingle();
      if (error) fail("look up passport code", error);
      return data ? toDirectoryRow(data as Row) : null;
    },

    async getByPassportNumber(passportNumber) {
      const { data, error } = await db.from("attendee_directory").select("*").eq("passport_number", passportNumber).maybeSingle();
      if (error) fail("look up passport", error);
      return data ? toDirectoryRow(data as Row) : null;
    },

    async listEvents() {
      const { data, error } = await db
        .from("events")
        .select(EVENT_COLS)
        .order("event_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (missingTable(error)) return [];
      if (error) fail("list events", error);
      return (data as Row[]).map(toEventRow);
    },

    async getEvent(id) {
      const { data, error } = await db.from("events").select(EVENT_COLS).eq("id", id).maybeSingle();
      if (error) fail("load event", error);
      return data ? toEventRow(data as Row) : null;
    },

    async createEvent({ name, eventDate }) {
      const { data, error } = await db.from("events").insert({ name, event_date: eventDate }).select(EVENT_COLS).single();
      if (error) fail("create event", error);
      return toEventRow(data as Row);
    },

    async deleteEvent(id) {
      const { data, error } = await db.from("events").delete().eq("id", id).select("id");
      if (error) fail("delete event", error);
      return Boolean(data?.length);
    },

    async eventsForAttendee(attendeeId) {
      const { data, error } = await db.from("event_attendees").select("added_at, events(id, name, event_date, created_at)").eq("attendee_id", attendeeId);
      if (missingTable(error)) return [];
      if (error) fail("load attended events", error);
      return (data as unknown as Row[])
        .flatMap((r) => {
          const e = r.events as Row | null;
          return e ? [{ id: e.id as string, name: e.name as string, eventDate: e.event_date as string, createdAt: e.created_at as string, addedAt: r.added_at as string }] : [];
        })
        .sort((a, b) => b.eventDate.localeCompare(a.eventDate) || b.createdAt.localeCompare(a.createdAt))
        .map((e) => ({ id: e.id, name: e.name, eventDate: e.eventDate, addedAt: e.addedAt }));
    },

    async eventAttendees(eventId) {
      const { data, error } = await db
        .from("event_attendees")
        .select("added_at, attendees(id, given_name, surname, passports(passport_number))")
        .eq("event_id", eventId)
        .order("added_at", { ascending: false });
      if (error) fail("load event attendees", error);
      return (data as unknown as Row[]).flatMap((r) => {
        const a = r.attendees as Row | null;
        const p = (a?.passports as Row[] | Row | undefined);
        const number = Array.isArray(p) ? p[0]?.passport_number : p?.passport_number;
        if (!a || !number) return [];
        return [{ attendeeId: a.id as string, givenName: a.given_name as string, surname: (a.surname as string) ?? "", passportNumber: number as string, addedAt: r.added_at as string }];
      });
    },

    async addToEvent(attendeeId, eventId) {
      const { error } = await db.from("event_attendees").insert({ attendee_id: attendeeId, event_id: eventId });
      if (!error) return "added";
      if (error.code === "23505") return "already";
      if (error.code === "23503") return "not-found";
      fail("add attendee to event", error);
    },

    async communityStats() {
      const [c, a, ev, dir] = await Promise.all([
        db.from("contributions").select("id, attendee_id, kind, url, created_at").order("created_at", { ascending: false }),
        db.from("event_attendees").select("attendee_id"),
        db.from("events").select("id", { count: "exact", head: true }),
        db.from("attendee_directory").select("attendee_id, given_name, surname, passport_number"),
      ]);
      if (c.error && !missingTable(c.error)) fail("load contributions", c.error);
      if (a.error && !missingTable(a.error)) fail("load attendance", a.error);
      if (dir.error) fail("load attendees", dir.error);
      const people = new Map(
        (dir.data as Row[]).map((r) => [
          r.attendee_id as string,
          { name: [r.given_name, r.surname].filter(Boolean).join(" "), passportNumber: r.passport_number as string },
        ]),
      );
      return buildCommunityStats(
        people,
        ((c.data ?? []) as Row[]).map((r) => ({ id: r.id as string, attendeeId: r.attendee_id as string, kind: r.kind as ContributionKind, url: r.url as string, createdAt: r.created_at as string })),
        ((a.data ?? []) as Row[]).map((r) => r.attendee_id as string),
        ev.count ?? 0,
      );
    },

    async deleteContribution(id) {
      const { data, error } = await db.from("contributions").delete().eq("id", id).select("id");
      if (error) fail("delete contribution", error);
      return Boolean(data?.length);
    },

    async removeFromEvent(attendeeId, eventId) {
      const { data, error } = await db.from("event_attendees").delete().eq("attendee_id", attendeeId).eq("event_id", eventId).select("event_id");
      if (error) fail("remove attendee from event", error);
      return Boolean(data?.length);
    },

    async uploadBackground(bytes) {
      const path = `backgrounds/${Date.now()}-${crypto.randomUUID()}.png`;
      const { error } = await db.storage.from(TEMPLATE_BUCKET).upload(path, bytes, { contentType: "image/png" });
      if (error) fail("upload template background", error);
      return db.storage.from(TEMPLATE_BUCKET).getPublicUrl(path).data.publicUrl;
    },
  };
}

function fromTemplateRow(row: Row): StoredTemplate {
  const config = (row.config ?? {}) as Row;
  const bg = (config.background ?? {}) as Row;
  const t = normaliseTemplate({
    ...config,
    name: row.name,
    widthMm: Number(row.width_mm),
    heightMm: Number(row.height_mm),
    background: { ...bg, src: row.background_path },
    printOffset: { xMm: Number(row.print_offset_x_mm), yMm: Number(row.print_offset_y_mm) },
  });
  return { ...t, id: row.id as string, version: Number(row.version), updatedAt: row.created_at as string };
}
