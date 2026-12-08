import { beforeEach, describe, expect, it } from "vitest";
import { demoRepo } from "@/lib/data/demo-repo";

const reg = (email: string, givenName = "Test") =>
  demoRepo.register({ givenName, surname: "User", email, organisation: "" }, null);
const job = (passportIds: string[], extra: Partial<{ requestId: string; supersede: boolean; mode: "full" | "variable" }> = {}) =>
  demoRepo.createPrintJobs({
    passportIds,
    mode: extra.mode ?? "full",
    requestId: extra.requestId ?? crypto.randomUUID(),
    isTest: false,
    supersede: extra.supersede ?? false,
    templateVersion: 1,
  });

describe("demo repository (mirrors database rules)", () => {
  beforeEach(() => {
    (globalThis as { __passportDemo?: unknown }).__passportDemo = undefined;
  });

  it("assigns sequential DELK8S passport numbers", async () => {
    const a = await reg("a@example.com");
    const b = await reg("b@example.com");
    if (a.result !== "created" || b.result !== "created") throw new Error("not created");
    expect(a.passportNumber).toMatch(/^DELK8S\d{6}$/);
    expect(Number(b.passportNumber.slice(6))).toBe(Number(a.passportNumber.slice(6)) + 1);
  });

  it("rejects duplicate registrations by normalised email without returning details", async () => {
    await reg("dup@example.com");
    expect(await reg("  DUP@Example.com ")).toEqual({ result: "duplicate" });
  });

  it("refuses to print passports that are not issued", async () => {
    const [pending] = await demoRepo.listDirectory({ status: "pending" });
    expect(await job([pending.passportId])).toMatchObject({ ok: false, reason: "not-issued" });
  });

  it("issues with an IST date and only once", async () => {
    const [pending] = await demoRepo.listDirectory({ status: "pending" });
    expect(await demoRepo.issue([pending.passportId])).toBe(1);
    expect(await demoRepo.issue([pending.passportId])).toBe(0);
    const row = await demoRepo.getByAttendee(pending.attendeeId);
    expect(row?.status).toBe("issued");
    expect(row?.issueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("prevents duplicate submissions and records confirmation", async () => {
    const [p] = await demoRepo.listDirectory({ status: "issued", search: "jose" });
    const requestId = crypto.randomUUID();
    const first = await job([p.passportId], { requestId });
    expect(first.ok).toBe(true);
    // The same click retried is idempotent.
    expect(await job([p.passportId], { requestId })).toEqual(first);
    // A new click while the first is unconfirmed is blocked.
    expect(await job([p.passportId])).toMatchObject({ ok: false, reason: "open-jobs" });
    // Opening the print dialog is not proof of printing.
    expect((await demoRepo.getByAttendee(p.attendeeId))?.lastPrintStatus).toBe("submitted");

    if (!first.ok) throw new Error();
    expect(await demoRepo.confirmPrintJobs([first.jobs[0].id], "failed", "jam")).toBe(1);
    // A confirmed job cannot be confirmed again.
    expect(await demoRepo.confirmPrintJobs([first.jobs[0].id], "printed", null)).toBe(0);
    expect((await job([p.passportId], { mode: "variable" })).ok).toBe(true);
  });

  it("supersedes an unconfirmed job only when asked, and flags reprints", async () => {
    const [p] = await demoRepo.listDirectory({ status: "issued", search: "satyam" });
    expect(p.printedCount).toBeGreaterThan(0);
    expect((await job([p.passportId])).ok).toBe(true);
    expect((await job([p.passportId], { supersede: true })).ok).toBe(true);
    const jobs = await demoRepo.listPrintJobs({ passportId: p.passportId });
    expect(jobs.filter((j) => j.status === "submitted")).toHaveLength(1);
    expect(jobs.some((j) => j.status === "cancelled")).toBe(true);
    expect(jobs[0].isReprint).toBe(true);
  });

  it("searches by name, email, passport number and Unicode", async () => {
    expect(await demoRepo.listDirectory({ search: "rudraksh" })).toHaveLength(1);
    expect(await demoRepo.listDirectory({ search: "ZOE@EXAMPLE" })).toHaveLength(1);
    expect(await demoRepo.listDirectory({ search: "DELK8S000001" })).toHaveLength(1);
    expect(await demoRepo.listDirectory({ search: "अर्जुन" })).toHaveLength(1);
  });

  it("rejects edits that collide with another attendee's email", async () => {
    const [a, b] = await demoRepo.listDirectory({});
    const res = await demoRepo.updateAttendee(a.attendeeId, { givenName: a.givenName, surname: a.surname, email: b.email.toUpperCase(), organisation: "" });
    expect(res).toEqual({ ok: false, error: "duplicate-email" });
  });

  it("versions saved templates", async () => {
    const t0 = await demoRepo.getTemplate();
    const t1 = await demoRepo.saveTemplate({ ...t0, printOffset: { xMm: 0.4, yMm: -0.2 } });
    expect(t1.version).toBe(t0.version + 1);
    expect((await demoRepo.getTemplate()).printOffset).toEqual({ xMm: 0.4, yMm: -0.2 });
  });

  it("deletes an attendee with passport and print jobs, and frees the email", async () => {
    const a = await reg("delete-me@example.com");
    if (a.result !== "created") throw new Error("setup");
    const [row] = await demoRepo.listDirectory({ search: "delete-me@example.com", status: "all", limit: 10 });
    await demoRepo.issue([row.passportId]);
    await job([row.passportId]);
    expect(await demoRepo.deleteAttendees([row.attendeeId])).toBe(1);
    expect(await demoRepo.getByAttendee(row.attendeeId)).toBeNull();
    expect((await demoRepo.listPrintJobs({ passportId: row.passportId })).length).toBe(0);
    expect(await demoRepo.deleteAttendees([row.attendeeId])).toBe(0);
    const again = await reg("delete-me@example.com");
    expect(again.result).toBe("created");
    if (again.result === "created") expect(again.passportNumber).not.toBe(row.passportNumber);
  });

  it("lists events newest first and checks each attendee in once", async () => {
    const older = await demoRepo.createEvent({ name: "Older", eventDate: "2026-01-01" });
    const newest = await demoRepo.createEvent({ name: "Newest", eventDate: "2030-01-01" });
    const events = await demoRepo.listEvents();
    expect(events[0].id).toBe(newest.id);
    expect(events.at(-1)?.id).toBe(older.id);

    const row = await demoRepo.getByPassportNumber("DELK8S000001");
    if (!row) throw new Error("seed");
    expect(await demoRepo.addToEvent(row.attendeeId, newest.id)).toBe("added");
    expect(await demoRepo.addToEvent(row.attendeeId, newest.id)).toBe("already");
    expect(await demoRepo.addToEvent(row.attendeeId, crypto.randomUUID())).toBe("not-found");
    expect((await demoRepo.eventsForAttendee(row.attendeeId))[0].id).toBe(newest.id);
    expect((await demoRepo.getEvent(newest.id))?.attendeeCount).toBe(1);
    expect((await demoRepo.eventAttendees(newest.id)).map((p) => p.passportNumber)).toEqual(["DELK8S000001"]);

    expect(await demoRepo.removeFromEvent(row.attendeeId, newest.id)).toBe(true);
    expect(await demoRepo.addToEvent(row.attendeeId, newest.id)).toBe("added");
    expect(await demoRepo.deleteEvent(newest.id)).toBe(true);
    expect((await demoRepo.eventsForAttendee(row.attendeeId)).some((e) => e.id === newest.id)).toBe(false);
  });

  it("finds passports by number and by their QR code", async () => {
    const row = await demoRepo.getByPassportNumber("DELK8S000002");
    expect(row?.givenName).toBe("Rudraksh");
    expect(row?.qrCode).toMatch(/^[0-9A-F]{24}$/);
    expect((await demoRepo.getByQrCode(row!.qrCode))?.passportNumber).toBe("DELK8S000002");
    expect(await demoRepo.getByQrCode("000000000000000000000000")).toBeNull();
    expect(await demoRepo.getByPassportNumber("DELK8S999999")).toBeNull();
  });
});
