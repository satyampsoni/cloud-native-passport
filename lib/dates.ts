export const IST = "Asia/Kolkata";

/** Today's calendar date in India (YYYY-MM-DD). */
export function istDateString(at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

/** "2026-12-08" → ["08", "12", "2026"] */
export function splitIsoDate(iso: string | null): [string, string, string] | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? [m[3], m[2], m[1]] : null;
}

/** dd/mm/yyyy, the format printed on the passport. */
export function formatIssueDate(iso: string | null): string {
  const parts = splitIsoDate(iso);
  return parts ? parts.join("/") : "—";
}

export function formatDateTimeIST(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/** "18 Oct 2026" from YYYY-MM-DD (calendar date, no time-zone shift). */
export function formatEventDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
