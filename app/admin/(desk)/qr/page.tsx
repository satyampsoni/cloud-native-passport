import type { Metadata } from "next";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/data";
import { QrActions } from "./qr-actions";

export const metadata: Metadata = { title: "Registration QR code" };

export default function QrPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-paper" />}>
      <Qr />
    </Suspense>
  );
}

async function registrationUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (configured) return `${configured}/register`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}/register`;
}

async function Qr() {
  await requireAdmin();
  const url = await registrationUrl();
  const svg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#18213F", light: "#FFFFFF" } });
  return (
    <div className="qr-poster grid gap-10 md:grid-cols-[360px_1fr]">
      <style>{`@media print { @page { size: A4; margin: 20mm; } body * { visibility: hidden; } .qr-poster, .qr-poster .qr-print, .qr-poster .qr-print * { visibility: visible; } .qr-poster .qr-print { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; } }`}</style>
      <div className="qr-print text-center">
        <p className="hidden text-3xl font-semibold print:block">Get your Community Passport</p>
        <div className="mx-auto w-full max-w-[360px] rounded-lg border border-line p-4 print:max-w-[120mm] print:border-0" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="mt-3 hidden text-lg print:block">Scan to register · Cloud Native New Delhi</p>
      </div>
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Registration QR code</h1>
        <p className="mt-2 max-w-prose text-sm text-muted">
          Attendees scan this code to open the registration form. Print it as a poster or download the SVG for slides
          and signage.
        </p>
        <p className="mt-5 text-xs text-muted">Links to</p>
        <p className="mt-1 font-mono text-sm break-all">{url}</p>
        {!process.env.NEXT_PUBLIC_SITE_URL && (
          <p className="mt-2 text-xs text-amber-700">Set NEXT_PUBLIC_SITE_URL to pin this to your production domain.</p>
        )}
        <QrActions svg={svg} />
      </div>
    </div>
  );
}
