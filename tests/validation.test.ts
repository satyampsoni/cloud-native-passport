import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { istDateString, splitIsoDate, formatIssueDate } from "@/lib/dates";
import { pngSize, sniffImage } from "@/lib/images";
import { cleanText, normaliseEmail, validateEvent, validateRegistration } from "@/lib/validation";

describe("registration validation", () => {
  it("accepts a minimal valid registration", () => {
    const { data, errors } = validateRegistration({ givenName: " Satyam ", surname: "", email: " Satyam@Example.COM ", organisation: "" });
    expect(errors).toEqual({});
    expect(data.givenName).toBe("Satyam");
    expect(data.email).toBe("Satyam@Example.COM");
  });

  it("requires given name and a valid email", () => {
    const { errors } = validateRegistration({ givenName: "", email: "not-an-email" });
    expect(errors.givenName).toBeDefined();
    expect(errors.email).toBeDefined();
  });

  it("limits field lengths", () => {
    const { errors } = validateRegistration({ givenName: "x".repeat(81), email: "a@b.co" });
    expect(errors.givenName).toMatch(/80/);
  });

  it("normalises emails for duplicate detection", () => {
    expect(normaliseEmail("  Name@Example.COM ")).toBe("name@example.com");
  });

  it("preserves spelling while normalising Unicode and whitespace", () => {
    expect(cleanText("  Zoe\u{308}   Ångström\n")).toBe("Zoë Ångström");
    expect(cleanText("अर्जुन")).toBe("अर्जुन");
  });
});

describe("event validation", () => {
  it("requires a name and a real date", () => {
    expect(validateEvent({ name: " KCD Delhi ", eventDate: "2026-12-08" })).toEqual({ data: { name: "KCD Delhi", eventDate: "2026-12-08" }, errors: {} });
    const { errors } = validateEvent({ name: "", eventDate: "2026-02-30" });
    expect(errors.name).toBeDefined();
    expect(errors.eventDate).toBeDefined();
  });
});

describe("dates", () => {
  it("uses Indian Standard Time for the issue date", () => {
    // 19:00 UTC on 7 Dec is 00:30 IST on 8 Dec.
    expect(istDateString(new Date("2026-12-07T19:00:00Z"))).toBe("2026-12-08");
    expect(istDateString(new Date("2026-12-07T18:00:00Z"))).toBe("2026-12-07");
  });
  it("formats dd/mm/yyyy", () => {
    expect(splitIsoDate("2026-12-08")).toEqual(["08", "12", "2026"]);
    expect(formatIssueDate("2026-12-08")).toBe("08/12/2026");
    expect(formatIssueDate(null)).toBe("—");
  });
});

describe("CSV export", () => {
  it("quotes and neutralises formulas", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+91 98")).toBe("'+91 98");
    expect(csvCell(null)).toBe("");
  });
  it("includes a UTF-8 BOM and CRLF rows", () => {
    const csv = toCsv(["a"], [["अ"]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("a\r\nअ\r\n");
  });
});

describe("image validation", () => {
  it("detects types from magic bytes", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
  it("reads PNG dimensions", () => {
    const png = new Uint8Array(24);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    new DataView(png.buffer).setUint32(16, 1619);
    new DataView(png.buffer).setUint32(20, 971);
    expect(pngSize(png)).toEqual({ width: 1619, height: 971 });
  });

  it("requires a project at registration and prints whatever is typed", () => {
    const base = { givenName: "A", surname: "", email: "a@example.com", organisation: "" };
    expect(validateRegistration({ ...base, homeProject: "" }, { requireProject: true }).errors.homeProject).toBeTruthy();
    expect(validateRegistration({ ...base, homeProject: "  kubeflow " }, { requireProject: true }).data.homeProject).toBe("kubeflow");
    expect(validateRegistration({ ...base, homeProject: "prometheus" }, { requireProject: true }).data.homeProject).toBe("Prometheus");
    expect(validateRegistration({ ...base, homeProject: "x".repeat(31) }, { requireProject: true }).errors.homeProject).toBeTruthy();
  });
});
