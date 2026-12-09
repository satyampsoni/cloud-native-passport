import type { ContributionKind } from "@/lib/contributions";
import type { PrintMode, StickerData, StickerTemplate, StoredTemplate } from "@/lib/sticker/types";
import type { RegistrationInput } from "@/lib/validation";
import type { ImageType } from "@/lib/images";

export type PassportStatus = "pending" | "issued";
export type PrintStatus = "submitted" | "printed" | "failed" | "cancelled";

export interface DirectoryRow {
  attendeeId: string;
  passportId: string;
  givenName: string;
  surname: string;
  email: string;
  organisation: string | null;
  hasPhoto: boolean;
  createdAt: string;
  updatedAt: string;
  passportNumber: string;
  type: string;
  membership: string;
  placeOfIssue: string;
  status: PassportStatus;
  issueDate: string | null;
  issuedAt: string | null;
  lastPrintStatus: PrintStatus | null;
  lastPrintAt: string | null;
  printedCount: number;
  /** Opaque code printed in the sticker's QR; maps back to this passport. */
  qrCode: string;
}

export interface Stats {
  totalRegistrations: number;
  pendingPassports: number;
  issuedPassports: number;
  submittedPrintJobs: number;
  awaitingConfirmation: number;
  failedPrintJobs: number;
}

export interface PrintJobRow {
  id: string;
  passportId: string | null;
  passportNumber: string | null;
  attendeeName: string | null;
  mode: PrintMode;
  status: PrintStatus;
  isTest: boolean;
  isReprint: boolean;
  templateVersion: number;
  note: string | null;
  createdAt: string;
  confirmedAt: string | null;
}

export interface EventRow {
  id: string;
  name: string;
  /** YYYY-MM-DD */
  eventDate: string;
  createdAt: string;
  attendeeCount: number;
}

/** An event on an attendee's record, with when they were checked in. */
export interface AttendedEvent {
  id: string;
  name: string;
  eventDate: string;
  addedAt: string;
}

export interface EventAttendee {
  attendeeId: string;
  givenName: string;
  surname: string;
  passportNumber: string;
  addedAt: string;
}

export type AddToEventResult = "added" | "already" | "not-found";

export interface ContributionInput {
  kind: ContributionKind;
  url: string;
  /** Canonical form used to reject the same link twice. */
  key: string;
}

export type SubmitContributionsResult =
  | { result: "ok"; added: number; duplicates: number; givenName: string }
  | { result: "not-found" }
  /** The passport exists but hasn't been issued at the desk yet. */
  | { result: "not-issued" }
  | { result: "unavailable" };

export interface ContributionRow {
  id: string;
  attendeeId: string;
  name: string;
  passportNumber: string;
  kind: ContributionKind;
  url: string;
  createdAt: string;
}

export interface LeaderRow {
  attendeeId: string;
  name: string;
  passportNumber: string;
  contributions: number;
  byKind: Partial<Record<ContributionKind, number>>;
  events: number;
}

export interface CommunityStats {
  /** Everyone with at least one contribution or check-in. */
  people: LeaderRow[];
  recent: ContributionRow[];
  totals: { contributions: number; contributors: number; checkIns: number; events: number };
}

export interface PhotoUpload {
  bytes: Uint8Array;
  type: ImageType;
}

export type RegisterResult =
  | { result: "created"; passportNumber: string; qrCode: string; givenName: string; surname: string; photoSaved: boolean }
  | { result: "duplicate" };

export interface PublicRepo {
  register(input: RegistrationInput, photo: PhotoUpload | null): Promise<RegisterResult>;
  /** An attendee adds links to things they published, identified by passport number and email. */
  submitContributions(passportNumber: string, email: string, links: ContributionInput[]): Promise<SubmitContributionsResult>;
  /** The active sticker layout (no attendee data), for the attendee's preview before registering. */
  getTemplate(): Promise<StoredTemplate>;
}

export interface CreatePrintJobsInput {
  passportIds: string[];
  mode: PrintMode;
  requestId: string;
  isTest: boolean;
  /** Cancel any unconfirmed job for these passports first (explicit reprint after a failure/abandon). */
  supersede: boolean;
  templateVersion: number;
}

export type CreatePrintJobsResult =
  | { ok: true; jobs: { id: string; passportId: string | null }[] }
  | { ok: false; reason: "open-jobs"; conflicts: { passportId: string; passportNumber: string; createdAt: string }[] }
  | { ok: false; reason: "not-issued"; passportNumbers: string[] };

export interface DirectoryQuery {
  search?: string;
  status?: PassportStatus | "all";
  limit?: number;
}

export interface AdminRepo {
  stats(): Promise<Stats>;
  listDirectory(query: DirectoryQuery): Promise<DirectoryRow[]>;
  getByAttendee(attendeeId: string): Promise<DirectoryRow | null>;
  getByPassports(passportIds: string[]): Promise<DirectoryRow[]>;
  updateAttendee(
    attendeeId: string,
    patch: RegistrationInput,
  ): Promise<{ ok: true } | { ok: false; error: "duplicate-email" | "not-found" }>;
  setPhoto(attendeeId: string, photo: PhotoUpload | null): Promise<void>;
  getPhoto(attendeeId: string): Promise<{ bytes: Uint8Array; contentType: string } | null>;
  /** Permanently deletes attendees with their passport, print jobs and photos. Returns how many were deleted. */
  deleteAttendees(attendeeIds: string[]): Promise<number>;
  issue(passportIds: string[]): Promise<number>;
  createPrintJobs(input: CreatePrintJobsInput): Promise<CreatePrintJobsResult>;
  confirmPrintJobs(jobIds: string[], status: Exclude<PrintStatus, "submitted">, note: string | null): Promise<number>;
  listPrintJobs(query: { passportId?: string; limit?: number }): Promise<PrintJobRow[]>;
  getTemplate(): Promise<StoredTemplate>;
  saveTemplate(template: StickerTemplate): Promise<StoredTemplate>;
  uploadBackground(bytes: Uint8Array): Promise<string>;
  getByPassportNumber(passportNumber: string): Promise<DirectoryRow | null>;
  getByQrCode(qrCode: string): Promise<DirectoryRow | null>;
  /** Newest first (event date, then creation time). */
  listEvents(): Promise<EventRow[]>;
  getEvent(eventId: string): Promise<EventRow | null>;
  createEvent(input: { name: string; eventDate: string }): Promise<EventRow>;
  deleteEvent(eventId: string): Promise<boolean>;
  /** Newest first. */
  eventsForAttendee(attendeeId: string): Promise<AttendedEvent[]>;
  eventAttendees(eventId: string): Promise<EventAttendee[]>;
  addToEvent(attendeeId: string, eventId: string): Promise<AddToEventResult>;
  removeFromEvent(attendeeId: string, eventId: string): Promise<boolean>;
  communityStats(): Promise<CommunityStats>;
  deleteContribution(id: string): Promise<boolean>;
}

export function stickerDataFromRow(row: DirectoryRow): StickerData {
  return {
    type: row.type,
    passportNumber: row.passportNumber,
    placeOfIssue: row.placeOfIssue,
    surname: row.surname,
    givenName: row.givenName,
    membership: row.membership,
    issueDate: row.status === "issued" ? row.issueDate : null,
    qrCode: row.qrCode,
  };
}

export function fullName(row: { givenName: string; surname: string }): string {
  return [row.givenName, row.surname].filter(Boolean).join(" ");
}
