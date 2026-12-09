import "server-only";
import { istDateString } from "@/lib/dates";
import { defaultStoredTemplate } from "@/lib/sticker/default-template";
import { normaliseTemplate } from "@/lib/sticker/validate";
import type { StickerTemplate, StoredTemplate } from "@/lib/sticker/types";
import { normaliseEmail, type RegistrationInput } from "@/lib/validation";
import type { ContributionKind } from "@/lib/contributions";
import { buildCommunityStats } from "./community";
import { readJson, writeJson } from "@/lib/local-store";
import type {
  AdminRepo,
  CreatePrintJobsInput,
  CreatePrintJobsResult,
  DirectoryQuery,
  DirectoryRow,
  EventRow,
  PhotoUpload,
  PrintJobRow,
  PrintStatus,
  PublicRepo,
  RegisterResult,
  Stats,
} from "./types";

/**
 * In-memory implementation used in demo mode. State lives for the lifetime of the
 * server process (it is reset on restart and is not shared between serverless instances).
 */
interface Attendee {
  id: string;
  givenName: string;
  surname: string;
  email: string;
  organisation: string | null;
  photo: { bytes: Uint8Array; contentType: string } | null;
  createdAt: string;
  updatedAt: string;
}
interface Passport {
  id: string;
  attendeeId: string;
  serial: number;
  type: string;
  membership: string;
  placeOfIssue: string;
  status: "pending" | "issued";
  issueDate: string | null;
  issuedAt: string | null;
  qrCode: string;
}
interface Job extends Omit<PrintJobRow, "passportNumber" | "attendeeName"> {
  requestId: string;
}
interface EventRec {
  id: string;
  name: string;
  eventDate: string;
  createdAt: string;
}
interface Attendance {
  eventId: string;
  attendeeId: string;
  addedAt: string;
}
interface ContributionRec {
  id: string;
  attendeeId: string;
  kind: ContributionKind;
  url: string;
  key: string;
  createdAt: string;
}
interface Store {
  contributions: ContributionRec[];
  attendees: Map<string, Attendee>;
  passports: Map<string, Passport>;
  jobs: Job[];
  serial: number;
  templates: StoredTemplate[];
  events: EventRec[];
  attendance: Attendance[];
}

const uuid = () => crypto.randomUUID();
const number = (serial: number) => "DELK8S" + String(serial).padStart(6, "0");

function avatar(initials: string, hue: number): { bytes: Uint8Array; contentType: string } {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 380"><rect width="300" height="380" fill="hsl(${hue} 30% 82%)"/><circle cx="150" cy="140" r="64" fill="hsl(${hue} 25% 45%)"/><path d="M36 380c0-78 52-134 114-134s114 56 114 134z" fill="hsl(${hue} 25% 45%)"/><text x="150" y="160" text-anchor="middle" font-family="sans-serif" font-size="56" font-weight="600" fill="#fff">${initials}</text></svg>`;
  return { bytes: new TextEncoder().encode(svg), contentType: "image/svg+xml" };
}

function seed(): Store {
  const store: Store = { attendees: new Map(), passports: new Map(), jobs: [], serial: 0, templates: [], events: [], attendance: [], contributions: [] };
  // LOCAL_SEED=false starts with an empty desk (for using local mode at a real event).
  if (process.env.LOCAL_SEED === "false") return store;
  const people: [string, string, string, string | null, boolean, number | null, PrintStatus | null][] = [
    ["Satyam", "Soni", "satyam@example.com", "CNCG New Delhi", true, 220, "printed"],
    ["Rudraksh", "Karpe", "rudraksh@example.com", "Kubernetes contributor", true, 20, "failed"],
    ["Arjav", "", "arjav@example.com", "IIT Delhi", false, null, null],
    ["Lakshminarayanan Srinivasa Raghavendra", "Venkataraghavan-Subramaniam Ramachandran", "lakshmi@example.com", null, false, 140, null],
    ["Zoë", "Ångström-Müller", "zoe@example.org", "CNCF Ambassadors", false, null, null],
    ["अर्जुन", "शर्मा", "arjun.sharma@example.in", "दिल्ली विश्वविद्यालय", false, null, null],
    ["José", "Núñez García", "jose@example.com", "Open Source Delhi", true, 300, null],
    ["Priya", "Raman", "priya@example.com", "", false, null, null],
  ];
  const start = Date.now() - people.length * 7 * 60_000;
  people.forEach(([given, surname, email, org, issued, hue, lastPrint], i) => {
    const createdAt = new Date(start + i * 7 * 60_000).toISOString();
    const a: Attendee = {
      id: uuid(),
      givenName: given,
      surname,
      email,
      organisation: org || null,
      photo: hue === null ? null : avatar((given[0] + (surname[0] ?? "")).toUpperCase(), hue),
      createdAt,
      updatedAt: createdAt,
    };
    store.attendees.set(a.id, a);
    const p: Passport = {
      id: uuid(),
      attendeeId: a.id,
      serial: ++store.serial,
      type: "P",
      membership: ["Kubernetes", "Prometheus", "Argo", "Helm", "OpenTelemetry", "Cilium"][store.serial % 6],
      placeOfIssue: "New Delhi",
      status: issued ? "issued" : "pending",
      issueDate: issued ? istDateString() : null,
      issuedAt: issued ? createdAt : null,
      qrCode: newQrCode(),
    };
    store.passports.set(p.id, p);
    if (lastPrint) {
      store.jobs.push({
        id: uuid(),
        requestId: uuid(),
        passportId: p.id,
        mode: "full",
        status: lastPrint,
        isTest: false,
        isReprint: false,
        templateVersion: 0,
        note: lastPrint === "failed" ? "Label jammed" : null,
        createdAt,
        confirmedAt: createdAt,
      });
    }
  });
  const kcd: EventRec = { id: uuid(), name: "KCD New Delhi", eventDate: "2026-10-18", createdAt: new Date(start - 86_400_000).toISOString() };
  store.events.push(kcd, { id: uuid(), name: "Cloud Native New Delhi Meetup", eventDate: istDateString(), createdAt: new Date(start).toISOString() });
  [...store.attendees.values()].slice(0, 3).forEach((a) => store.attendance.push({ eventId: kcd.id, attendeeId: a.id, addedAt: kcd.createdAt }));
  const [first, second] = [...store.attendees.values()];
  const sample: [Attendee | undefined, ContributionKind, string][] = [
    [first, "blog", "https://dev.to/example/my-first-cloud-native-new-delhi-meetup"],
    [first, "linkedin", "https://www.linkedin.com/posts/example-kcd-new-delhi"],
    [first, "video", "https://www.youtube.com/watch?v=example1"],
    [second, "twitter", "https://x.com/example/status/1"],
  ];
  for (const [a, kind, url] of sample)
    if (a) store.contributions.push({ id: uuid(), attendeeId: a.id, kind, url, key: url.toLowerCase(), createdAt: new Date(start).toISOString() });
  return store;
}

/** 24 random upper-case hex characters, like the database default. */
function newQrCode(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

// ---- persistence (local mode) ----
type Photo = { bytes: Uint8Array; contentType: string };
interface Snapshot {
  attendees: (Omit<Attendee, "photo"> & { photo: { b64: string; contentType: string } | null })[];
  passports: Passport[];
  jobs: Job[];
  serial: number;
  templates: StoredTemplate[];
  events?: EventRec[];
  attendance?: Attendance[];
  contributions?: ContributionRec[];
}
const FILE = "local-data.json";

function load(): Store | null {
  const s = readJson<Snapshot>(FILE);
  if (!s) return null;
  return {
    attendees: new Map(
      s.attendees.map((a) => [
        a.id,
        { ...a, photo: a.photo ? ({ bytes: new Uint8Array(Buffer.from(a.photo.b64, "base64")), contentType: a.photo.contentType } as Photo) : null },
      ]),
    ),
    // Snapshots from before QR codes existed get one now.
    passports: new Map(s.passports.map((p) => [p.id, { ...p, qrCode: p.qrCode ?? newQrCode() }])),
    jobs: s.jobs,
    serial: s.serial,
    templates: s.templates,
    events: s.events ?? [],
    attendance: s.attendance ?? [],
    contributions: s.contributions ?? [],
  };
}

function save() {
  const s = store();
  const snap: Snapshot = {
    attendees: [...s.attendees.values()].map((a) => ({
      ...a,
      photo: a.photo ? { b64: Buffer.from(a.photo.bytes).toString("base64"), contentType: a.photo.contentType } : null,
    })),
    passports: [...s.passports.values()],
    jobs: s.jobs,
    serial: s.serial,
    templates: s.templates,
    events: s.events,
    attendance: s.attendance,
    contributions: s.contributions,
  };
  writeJson(FILE, snap);
}

const g = globalThis as unknown as { __passportDemo?: Store };
const store = (): Store => {
  if (!g.__passportDemo) {
    g.__passportDemo = load() ?? seed();
  }
  return g.__passportDemo;
};

function row(p: Passport): DirectoryRow {
  const s = store();
  const a = s.attendees.get(p.attendeeId)!;
  const jobs = s.jobs.filter((j) => j.passportId === p.id && !j.isTest);
  const last = jobs.at(-1) ?? null;
  return {
    attendeeId: a.id,
    passportId: p.id,
    givenName: a.givenName,
    surname: a.surname,
    email: a.email,
    organisation: a.organisation,
    hasPhoto: Boolean(a.photo),
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    passportNumber: number(p.serial),
    type: p.type,
    membership: p.membership,
    placeOfIssue: p.placeOfIssue,
    status: p.status,
    issueDate: p.issueDate,
    issuedAt: p.issuedAt,
    lastPrintStatus: last?.status ?? null,
    lastPrintAt: last?.createdAt ?? null,
    printedCount: jobs.filter((j) => j.status === "printed").length,
    qrCode: p.qrCode,
  };
}

const newestFirst = (a: { eventDate: string; createdAt: string }, b: { eventDate: string; createdAt: string }) =>
  b.eventDate.localeCompare(a.eventDate) || b.createdAt.localeCompare(a.createdAt);

function eventRow(e: EventRec): EventRow {
  return { ...e, attendeeCount: store().attendance.filter((x) => x.eventId === e.id).length };
}

const allRows = () =>
  [...store().passports.values()].map(row).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const repo: PublicRepo & AdminRepo = {
  async register(input: RegistrationInput, photo: PhotoUpload | null): Promise<RegisterResult> {
    const s = store();
    const key = normaliseEmail(input.email);
    if ([...s.attendees.values()].some((a) => normaliseEmail(a.email) === key)) return { result: "duplicate" };
    const now = new Date().toISOString();
    const a: Attendee = {
      id: uuid(),
      givenName: input.givenName,
      surname: input.surname,
      email: input.email,
      organisation: input.organisation || null,
      photo: photo ? { bytes: photo.bytes, contentType: photo.type.mime } : null,
      createdAt: now,
      updatedAt: now,
    };
    s.attendees.set(a.id, a);
    const p: Passport = {
      id: uuid(),
      attendeeId: a.id,
      serial: ++s.serial,
      type: "P",
      membership: input.homeProject ?? "",
      placeOfIssue: "New Delhi",
      status: "pending",
      issueDate: null,
      issuedAt: null,
      qrCode: newQrCode(),
    };
    s.passports.set(p.id, p);
    return { result: "created", passportNumber: number(p.serial), qrCode: p.qrCode, givenName: a.givenName, surname: a.surname, photoSaved: Boolean(photo) };
  },

  async stats(): Promise<Stats> {
    const s = store();
    const passports = [...s.passports.values()];
    const jobs = s.jobs.filter((j) => !j.isTest);
    return {
      totalRegistrations: s.attendees.size,
      pendingPassports: passports.filter((p) => p.status === "pending").length,
      issuedPassports: passports.filter((p) => p.status === "issued").length,
      submittedPrintJobs: jobs.length,
      awaitingConfirmation: jobs.filter((j) => j.status === "submitted").length,
      failedPrintJobs: jobs.filter((j) => j.status === "failed").length,
    };
  },

  async listDirectory({ search, status, limit = 500 }: DirectoryQuery) {
    const q = search?.trim().toLowerCase();
    return allRows()
      .filter((r) => !status || status === "all" || r.status === status)
      .filter(
        (r) =>
          !q ||
          [r.givenName, r.surname, r.email, r.passportNumber, r.organisation ?? ""].join(" ").toLowerCase().includes(q),
      )
      .slice(0, limit);
  },

  async getByAttendee(attendeeId) {
    return allRows().find((r) => r.attendeeId === attendeeId) ?? null;
  },

  async getByPassports(ids) {
    const set = new Set(ids);
    return allRows().filter((r) => set.has(r.passportId));
  },

  async updateAttendee(attendeeId, patch) {
    const s = store();
    const a = s.attendees.get(attendeeId);
    if (!a) return { ok: false, error: "not-found" };
    const key = normaliseEmail(patch.email);
    if ([...s.attendees.values()].some((o) => o.id !== a.id && normaliseEmail(o.email) === key))
      return { ok: false, error: "duplicate-email" };
    Object.assign(a, {
      givenName: patch.givenName,
      surname: patch.surname,
      email: patch.email,
      organisation: patch.organisation || null,
      updatedAt: new Date().toISOString(),
    });
    if (patch.homeProject) for (const p of s.passports.values()) if (p.attendeeId === a.id) p.membership = patch.homeProject;
    return { ok: true };
  },

  async setPhoto(attendeeId, photo) {
    const a = store().attendees.get(attendeeId);
    if (!a) return;
    a.photo = photo ? { bytes: photo.bytes, contentType: photo.type.mime } : null;
    a.updatedAt = new Date().toISOString();
  },

  async getPhoto(attendeeId) {
    return store().attendees.get(attendeeId)?.photo ?? null;
  },

  async getByQrCode(qrCode) {
    return allRows().find((r) => r.qrCode === qrCode) ?? null;
  },

  async getByPassportNumber(passportNumber) {
    return allRows().find((r) => r.passportNumber === passportNumber) ?? null;
  },

  async listEvents() {
    return store().events.map(eventRow).sort(newestFirst);
  },

  async getEvent(id) {
    const e = store().events.find((x) => x.id === id);
    return e ? eventRow(e) : null;
  },

  async createEvent({ name, eventDate }) {
    const e: EventRec = { id: uuid(), name, eventDate, createdAt: new Date().toISOString() };
    store().events.push(e);
    return eventRow(e);
  },

  async deleteEvent(id) {
    const s = store();
    const before = s.events.length;
    s.events = s.events.filter((e) => e.id !== id);
    s.attendance = s.attendance.filter((x) => x.eventId !== id);
    return s.events.length < before;
  },

  async eventsForAttendee(attendeeId) {
    const s = store();
    return s.attendance
      .filter((x) => x.attendeeId === attendeeId)
      .flatMap((x) => {
        const e = s.events.find((ev) => ev.id === x.eventId);
        return e ? [{ id: e.id, name: e.name, eventDate: e.eventDate, addedAt: x.addedAt, createdAt: e.createdAt }] : [];
      })
      .sort(newestFirst)
      .map((e) => ({ id: e.id, name: e.name, eventDate: e.eventDate, addedAt: e.addedAt }));
  },

  async eventAttendees(eventId) {
    const s = store();
    return s.attendance
      .filter((x) => x.eventId === eventId)
      .flatMap((x) => {
        const a = s.attendees.get(x.attendeeId);
        const p = [...s.passports.values()].find((q) => q.attendeeId === x.attendeeId);
        return a && p ? [{ attendeeId: a.id, givenName: a.givenName, surname: a.surname, passportNumber: number(p.serial), addedAt: x.addedAt }] : [];
      })
      .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  },

  async addToEvent(attendeeId, eventId) {
    const s = store();
    if (!s.attendees.has(attendeeId) || !s.events.some((e) => e.id === eventId)) return "not-found";
    if (s.attendance.some((x) => x.attendeeId === attendeeId && x.eventId === eventId)) return "already";
    s.attendance.push({ attendeeId, eventId, addedAt: new Date().toISOString() });
    return "added";
  },

  async submitContributions(passportNumber, email, links) {
    const s = store();
    const p = [...s.passports.values()].find((x) => number(x.serial) === passportNumber);
    const a = p && s.attendees.get(p.attendeeId);
    if (!a || normaliseEmail(a.email) !== normaliseEmail(email)) return { result: "not-found" };
    if (p.status !== "issued") return { result: "not-issued" };
    let added = 0;
    for (const l of links) {
      if (s.contributions.some((c) => c.key === l.key)) continue;
      s.contributions.push({ id: uuid(), attendeeId: a.id, kind: l.kind, url: l.url, key: l.key, createdAt: new Date().toISOString() });
      added++;
    }
    return { result: "ok", added, duplicates: links.length - added, givenName: a.givenName };
  },

  async communityStats() {
    const s = store();
    const people = new Map(
      [...s.passports.values()].map((p) => {
        const a = s.attendees.get(p.attendeeId)!;
        return [a.id, { name: [a.givenName, a.surname].filter(Boolean).join(" "), passportNumber: number(p.serial) }];
      }),
    );
    return buildCommunityStats(people, s.contributions, s.attendance.map((x) => x.attendeeId), s.events.length);
  },

  async deleteContribution(id) {
    const s = store();
    const before = s.contributions.length;
    s.contributions = s.contributions.filter((c) => c.id !== id);
    return s.contributions.length < before;
  },

  async removeFromEvent(attendeeId, eventId) {
    const s = store();
    const before = s.attendance.length;
    s.attendance = s.attendance.filter((x) => !(x.attendeeId === attendeeId && x.eventId === eventId));
    return s.attendance.length < before;
  },

  async deleteAttendees(ids) {
    const s = store();
    let count = 0;
    for (const id of ids) {
      if (!s.attendees.delete(id)) continue;
      count++;
      s.attendance = s.attendance.filter((x) => x.attendeeId !== id);
      s.contributions = s.contributions.filter((x) => x.attendeeId !== id);
      for (const [pid, p] of s.passports) {
        if (p.attendeeId !== id) continue;
        s.passports.delete(pid);
        s.jobs = s.jobs.filter((j) => j.passportId !== pid);
      }
    }
    return count;
  },

  async issue(ids) {
    let count = 0;
    for (const id of ids) {
      const p = store().passports.get(id);
      if (p && p.status === "pending") {
        Object.assign(p, { status: "issued", issueDate: istDateString(), issuedAt: new Date().toISOString() });
        count++;
      }
    }
    return count;
  },

  async createPrintJobs(input: CreatePrintJobsInput): Promise<CreatePrintJobsResult> {
    const s = store();
    const existing = s.jobs.filter((j) => j.requestId === input.requestId);
    if (existing.length) return { ok: true, jobs: existing.map((j) => ({ id: j.id, passportId: j.passportId })) };
    const now = new Date().toISOString();
    if (input.isTest) {
      const job: Job = {
        id: uuid(), requestId: input.requestId, passportId: null, mode: input.mode, status: "submitted",
        isTest: true, isReprint: false, templateVersion: input.templateVersion, note: null, createdAt: now, confirmedAt: null,
      };
      s.jobs.push(job);
      return { ok: true, jobs: [{ id: job.id, passportId: null }] };
    }
    const passports = input.passportIds.map((id) => s.passports.get(id)).filter((p): p is Passport => Boolean(p));
    const notIssued = passports.filter((p) => p.status !== "issued");
    if (notIssued.length) return { ok: false, reason: "not-issued", passportNumbers: notIssued.map((p) => number(p.serial)) };
    const open = s.jobs.filter((j) => j.status === "submitted" && j.passportId && input.passportIds.includes(j.passportId));
    if (open.length && !input.supersede) {
      return {
        ok: false,
        reason: "open-jobs",
        conflicts: open.map((j) => ({ passportId: j.passportId!, passportNumber: number(s.passports.get(j.passportId!)!.serial), createdAt: j.createdAt })),
      };
    }
    for (const j of open) Object.assign(j, { status: "cancelled", confirmedAt: now, note: "Superseded by a new print request" });
    const jobs = passports.map((p): Job => ({
      id: uuid(),
      requestId: input.requestId,
      passportId: p.id,
      mode: input.mode,
      status: "submitted",
      isTest: false,
      isReprint: s.jobs.some((j) => j.passportId === p.id && j.status === "printed"),
      templateVersion: input.templateVersion,
      note: null,
      createdAt: now,
      confirmedAt: null,
    }));
    s.jobs.push(...jobs);
    return { ok: true, jobs: jobs.map((j) => ({ id: j.id, passportId: j.passportId })) };
  },

  async confirmPrintJobs(jobIds, status, note) {
    let n = 0;
    for (const j of store().jobs) {
      if (jobIds.includes(j.id) && j.status === "submitted") {
        Object.assign(j, { status, note, confirmedAt: new Date().toISOString() });
        n++;
      }
    }
    return n;
  },

  async listPrintJobs({ passportId, limit = 200 }) {
    const s = store();
    return s.jobs
      .filter((j) => !passportId || j.passportId === passportId)
      .slice()
      .reverse()
      .slice(0, limit)
      .map((j): PrintJobRow => {
        const p = j.passportId ? s.passports.get(j.passportId) : undefined;
        const a = p ? s.attendees.get(p.attendeeId) : undefined;
        const { requestId: _requestId, ...rest } = j;
        void _requestId;
        return {
          ...rest,
          passportNumber: p ? number(p.serial) : null,
          attendeeName: a ? [a.givenName, a.surname].filter(Boolean).join(" ") : null,
        };
      });
  },

  async getTemplate() {
    return structuredClone(store().templates.at(-1) ?? defaultStoredTemplate());
  },

  async saveTemplate(template: StickerTemplate) {
    const s = store();
    const saved: StoredTemplate = {
      ...normaliseTemplate(template),
      id: uuid(),
      version: (s.templates.at(-1)?.version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    s.templates.push(saved);
    return structuredClone(saved);
  },

  async uploadBackground(bytes) {
    // Demo mode: keep the image inline. (Supabase mode stores it in Storage.)
    return "data:image/png;base64," + Buffer.from(bytes).toString("base64");
  },
};

const MUTATIONS = ["register", "updateAttendee", "setPhoto", "issue", "deleteAttendees", "createPrintJobs", "confirmPrintJobs", "saveTemplate", "createEvent", "deleteEvent", "addToEvent", "removeFromEvent", "submitContributions", "deleteContribution"] as const;

/** Local repository: every mutating call is written through to .data/local-data.json. */
export const demoRepo: PublicRepo & AdminRepo = { ...repo };
for (const name of MUTATIONS) {
  const fn = repo[name] as (...args: unknown[]) => Promise<unknown>;
  (demoRepo as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => {
    const result = await fn(...args);
    save();
    return result;
  };
}
