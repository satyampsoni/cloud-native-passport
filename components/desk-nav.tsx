"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const LINKS = [
  { href: "/admin", label: "Desk" },
  { href: "/admin/scan", label: "Scan" },
  { href: "/admin/events", label: "Events" },
  { href: "/admin/community", label: "Community" },
  { href: "/admin/prints", label: "Print history" },
  { href: "/admin/template", label: "Template" },
  { href: "/admin/qr", label: "QR code" },
] as const;

/** Phones get the on-the-floor tools only; print history and the registration QR stay on the desktop. */
const MOBILE_MORE = LINKS.filter((l) => l.href === "/admin/template" || l.href === "/admin/community");

const isActive = (href: string, path: string) =>
  href === "/admin" ? path === "/admin" || path.startsWith("/admin/attendees") : path.startsWith(href);

/** Desktop navigation in the header. */
export function DeskNav() {
  const path = usePathname();
  return (
    <nav className="hidden items-center gap-1 text-sm md:flex">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`rounded-lg px-3 py-1.5 font-medium whitespace-nowrap transition-colors duration-150 ${isActive(l.href, path) ? "bg-brand-50 text-brand-700" : "text-muted hover:bg-paper hover:text-navy"}`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

const icon = {
  desk: "M4 5h16M4 12h16M4 19h10",
  scan: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h3v3H8zM13 13h3v3h-3zM13 9h3M9 15h2",
  events: "M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};
function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Phone navigation: a bottom tab bar within thumb reach, with the rest under "More". */
export function MobileTabBar({ signOut, demo }: { signOut: () => Promise<void>; demo: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const moreActive = MOBILE_MORE.some((l) => path.startsWith(l.href));

  useEffect(() => setOpen(false), [path]); // eslint-disable-line react-hooks/set-state-in-effect -- close the sheet after navigating
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const tab = (active: boolean) =>
    `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${active ? "text-brand-700" : "text-muted active:text-navy"}`;

  return (
    <>
      {open && (
        <div className="no-print fixed inset-0 z-40 bg-navy/30 md:hidden" onClick={() => setOpen(false)} aria-hidden />
      )}
      <div
        ref={sheet}
        role="dialog"
        aria-label="More"
        aria-hidden={!open}
        className={`no-print fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-t border-line bg-white px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+5rem)] shadow-[0_-12px_32px_-12px_rgba(11,31,58,0.25)] transition-transform duration-200 md:hidden ${open ? "translate-y-0" : "pointer-events-none translate-y-full"}`}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" aria-hidden />
        <ul className="divide-y divide-line rounded-xl border border-line">
          {MOBILE_MORE.map((l) => (
            <li key={l.href}>
              <Link href={l.href} tabIndex={open ? 0 : -1} className={`flex min-h-12 items-center px-4 text-[15px] font-medium ${isActive(l.href, path) ? "text-brand-700" : "text-navy"}`}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between px-1 text-sm text-muted">
          {demo ? <span className="badge bg-amber-50 text-amber-800 ring-1 ring-amber-200">Local mode</span> : <span />}
          <form action={signOut}>
            <button className="btn-secondary" tabIndex={open ? 0 : -1}>Sign out</button>
          </form>
        </div>
      </div>
      <nav
        aria-label="Desk"
        className="desk-tabbar no-print fixed inset-x-0 bottom-0 z-50 flex border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <Link href="/admin" className={tab(isActive("/admin", path))} aria-current={isActive("/admin", path) ? "page" : undefined}>
          <Icon d={icon.desk} /> Desk
        </Link>
        <Link href="/admin/scan" className={tab(isActive("/admin/scan", path))} aria-current={isActive("/admin/scan", path) ? "page" : undefined}>
          <span className={`-mt-5 flex size-12 items-center justify-center rounded-full shadow-[0_6px_16px_-6px_rgba(0,114,229,0.6)] ring-4 ring-white ${isActive("/admin/scan", path) ? "bg-brand-700 text-white" : "bg-brand-600 text-white"}`}>
            <Icon d={icon.scan} />
          </span>
          Scan
        </Link>
        <Link href="/admin/events" className={tab(isActive("/admin/events", path))} aria-current={isActive("/admin/events", path) ? "page" : undefined}>
          <Icon d={icon.events} /> Events
        </Link>
        <button type="button" className={tab(open || moreActive)} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon d={icon.more} /> More
        </button>
      </nav>
    </>
  );
}
