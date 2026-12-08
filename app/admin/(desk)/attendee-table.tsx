"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useToast } from "@/components/toast";
import { Spinner } from "@/components/spinner";
import { issuePassportsAction } from "@/app/admin/actions";
import { usePrinter } from "@/components/print/printer-provider";
import { DeleteAttendeesButton } from "@/components/delete-attendees";
import { PrintModeToggle, usePrintMode } from "@/components/print/use-print-mode";
import { PassportBadge, PrintStatusText } from "@/components/status-badge";
import { formatDateTimeIST } from "@/lib/dates";
import { fullName, type DirectoryRow, type PassportStatus } from "@/lib/data/types";

export function AttendeeTable({ rows, q, status }: { rows: DirectoryRow[]; q: string; status: PassportStatus | "all" }) {
  const router = useRouter();
  const pathname = usePathname();
  const printer = usePrinter();
  const [mode, setMode] = usePrintMode();
  const [search, setSearch] = useState(q);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [issuing, startIssue] = useTransition();
  const [searching, startSearch] = useTransition();
  const toast = useToast();
  const searchRef = useRef<HTMLInputElement>(null);

  // "/" jumps to search from anywhere on the desk.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || el.closest("input, textarea, select, [contenteditable]")) return;
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Debounced search → URL (?q=), so results are server-filtered and shareable.
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (status !== "all") params.set("status", status);
      startSearch(() => router.replace(`${pathname}${params.size ? "?" + params : ""}`, { scroll: false }));
    }, 250);
    return () => clearTimeout(t);
  }, [search, q, status, pathname, router]);

  // Drop selections that are no longer visible.
  const visible = useMemo(() => new Set(rows.map((r) => r.passportId)), [rows]);
  const sel = useMemo(() => new Set([...selected].filter((id) => visible.has(id))), [selected, visible]);
  const selectedRows = rows.filter((r) => sel.has(r.passportId));
  const pendingSel = selectedRows.filter((r) => r.status === "pending");
  const allChecked = rows.length > 0 && sel.size === rows.length;

  const toggle = (id: string) => {
    const next = new Set(sel);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };
  const issue = (ids: string[]) => startIssue(async () => {
    const res = await issuePassportsAction(ids);
    const n = res.issued;
    toast(n === 1 ? "Passport issued" : `${n} passports issued`);
    router.refresh();
  });

  const filterHref = (s: PassportStatus | "all") => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (s !== "all") params.set("status", s);
    return `/admin${params.size ? "?" + params : ""}`;
  };
  const exportHref = `/api/admin/export?${new URLSearchParams({ ...(q ? { q } : {}), status })}`;

  return (
    <section className="mt-8" aria-label="Attendees">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && search) {
                e.preventDefault();
                setSearch("");
              }
            }}
            placeholder="Search name, email or passport no."
            className="input w-80 pr-10"
            aria-label="Search attendees"
          />
          <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-muted">
            {searching ? (
              <Spinner className="size-3.5" />
            ) : (
              !search && <kbd className="rounded border border-line bg-paper px-1.5 font-mono text-[11px] leading-5">/</kbd>
            )}
          </span>
        </div>
        <div className="flex rounded-md border border-line p-0.5 text-[13px]">
          {(["all", "pending", "issued"] as const).map((s) => (
            <Link
              key={s}
              href={filterHref(s)}
              replace
              scroll={false}
              className={`h-7 rounded px-3 leading-7 font-medium capitalize ${status === s ? "bg-brand-50 text-brand-700" : "text-muted hover:text-navy"}`}
            >
              {s}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <PrintModeToggle mode={mode} onChange={setMode} />
          <a href={exportHref} className="btn-secondary btn-sm">Export CSV</a>
        </div>
      </div>

      {sel.size > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm">
          <span className="font-medium">{sel.size} selected</span>
          <button className="btn-ghost btn-sm text-muted" onClick={() => setSelected(new Set())}>Clear</button>
          <div className="ml-auto flex gap-2">
            <DeleteAttendeesButton
              className="btn-ghost btn-sm text-accent hover:bg-accent-soft"
              targets={selectedRows.map((r) => ({
                attendeeId: r.attendeeId,
                name: [r.givenName, r.surname].filter(Boolean).join(" "),
                passportNumber: r.passportNumber,
              }))}
              onDeleted={() => setSelected(new Set())}
            />
            {pendingSel.length > 0 && (
              <button className="btn-secondary btn-sm" disabled={issuing} onClick={() => issue(pendingSel.map((r) => r.passportId))}>
                Issue {pendingSel.length}
              </button>
            )}
            <button
              className="btn-secondary btn-sm"
              disabled={printer.busy}
              onClick={() => printer.downloadPdf({ passportIds: [...sel], mode })}
            >
              Download PDF
            </button>
            <button
              className="btn-primary btn-sm"
              disabled={printer.busy}
              onClick={() => printer.print({ passportIds: selectedRows.map((r) => r.passportId), mode })}
            >
              Print {sel.size} {sel.size === 1 ? "sticker" : "stickers"}
            </button>
          </div>
        </div>
      )}

      <div className={`mt-4 rounded-xl border border-line transition-opacity duration-200 ${searching ? "opacity-60" : ""}`}>
        <table className="w-full text-left text-sm">
          <thead className="sticky top-[57px] z-10 border-b border-line bg-paper text-xs text-muted">
            <tr>
              <th className="w-10 py-2.5 pl-4">
                <input
                  type="checkbox"
                  className="size-4 accent-brand-600"
                  aria-label="Select all"
                  checked={allChecked}
                  onChange={() => setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.passportId)))}
                />
              </th>
              <th className="py-2.5 pr-4 font-medium">Name</th>
              <th className="py-2.5 pr-4 font-medium">Passport no.</th>
              <th className="py-2.5 pr-4 font-medium">Registered</th>
              <th className="py-2.5 pr-4 font-medium">Status</th>
              <th className="py-2.5 pr-4 font-medium">Last print</th>
              <th className="py-2.5 pr-4 text-right font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr
                key={r.passportId}
                onClick={(e) => {
                  // Whole row opens the attendee, except clicks on its controls.
                  if ((e.target as HTMLElement).closest("a, button, input, label")) return;
                  if (window.getSelection()?.toString()) return;
                  router.push(`/admin/attendees/${r.attendeeId}`);
                }}
                className={`row-cv group cursor-pointer transition-colors duration-100 ${sel.has(r.passportId) ? "bg-brand-50" : "hover:bg-paper"}`}
              >
                <td className="py-3 pl-4">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-600"
                    aria-label={`Select ${fullName(r)}`}
                    checked={sel.has(r.passportId)}
                    onChange={() => toggle(r.passportId)}
                  />
                </td>
                <td className="max-w-[320px] py-3 pr-4">
                  <Link href={`/admin/attendees/${r.attendeeId}`} className="block truncate font-medium hover:underline">
                    {fullName(r)}
                  </Link>
                  <div className="truncate text-xs text-muted">
                    {r.email}
                    {r.organisation ? ` · ${r.organisation}` : ""}
                  </div>
                </td>
                <td className="py-3 pr-4 font-mono text-[13px] tracking-wide">{r.passportNumber}</td>
                <td className="py-3 pr-4 whitespace-nowrap text-muted tabular-nums">{formatDateTimeIST(r.createdAt)}</td>
                <td className="py-3 pr-4"><PassportBadge status={r.status} /></td>
                <td className="py-3 pr-4"><PrintStatusText status={r.lastPrintStatus} /></td>
                <td className="py-3 pr-4">
                  <div className="flex justify-end gap-1.5">
                    {r.status === "pending" ? (
                      <button className="btn-secondary btn-sm" disabled={issuing} onClick={() => issue([r.passportId])}>
                        Issue
                      </button>
                    ) : (
                      <button
                        className="btn-secondary btn-sm"
                        disabled={printer.busy}
                        onClick={() => printer.print({ passportIds: [r.passportId], mode })}
                      >
                        {r.printedCount > 0 ? "Reprint" : "Print"}
                      </button>
                    )}
                    <Link href={`/admin/attendees/${r.attendeeId}`} className="btn-ghost btn-sm text-muted">
                      Open
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center text-sm text-muted">
                  {q || status !== "all" ? (
                    <>
                      <p className="font-medium text-navy">No attendees match</p>
                      <p className="mt-1">Try a different name, email or passport number.</p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium text-navy">No registrations yet</p>
                      <p className="mt-1">
                        Share the{" "}
                        <Link href="/admin/qr" className="font-medium text-brand-600 hover:underline">
                          registration QR code
                        </Link>{" "}
                        to get started.
                      </p>
                    </>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length >= 500 && <p className="mt-2 text-xs text-muted">Showing the 500 most recent. Refine the search to find others.</p>}
    </section>
  );
}
