import { adminOrNull } from "@/lib/data";
import { toCsv } from "@/lib/csv";
import { istDateString } from "@/lib/dates";
import type { PassportStatus } from "@/lib/data/types";

export async function GET(req: Request) {
  const admin = await adminOrNull();
  if (!admin) return new Response("Unauthorised", { status: 401 });
  const url = new URL(req.url);
  const s = url.searchParams.get("status");
  const status: PassportStatus | "all" = s === "pending" || s === "issued" ? s : "all";
  const rows = await admin.repo.listDirectory({ search: url.searchParams.get("q") ?? undefined, status, limit: 100_000 });
  const csv = toCsv(
    ["passport_number", "given_name", "surname", "email", "organisation", "status", "issue_date", "registered_at", "issued_at", "last_print_status", "printed_count", "has_photo"],
    rows.map((r) => [r.passportNumber, r.givenName, r.surname, r.email, r.organisation ?? "", r.status, r.issueDate ?? "", r.createdAt, r.issuedAt ?? "", r.lastPrintStatus ?? "", r.printedCount, r.hasPhoto ? "yes" : "no"]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="passport-attendees-${istDateString()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
