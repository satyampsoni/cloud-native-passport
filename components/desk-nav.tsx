"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Desk" },
  { href: "/admin/scan", label: "Scan" },
  { href: "/admin/events", label: "Events" },
  { href: "/admin/prints", label: "Print history" },
  { href: "/admin/template", label: "Template" },
  { href: "/admin/qr", label: "QR code" },
] as const;

export function DeskNav() {
  const path = usePathname();
  return (
    <nav className="flex items-center gap-1 text-sm">
      {LINKS.map((l) => {
        const active = l.href === "/admin" ? path === "/admin" || path.startsWith("/admin/attendees") : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-lg px-3 py-1.5 font-medium transition-colors duration-150 ${active ? "bg-brand-50 text-brand-700" : "text-muted hover:bg-paper hover:text-navy"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
