import type { Metadata } from "next";
import Link from "next/link";
import { BrandLockup } from "@/components/brand";
import { ContributeForm } from "./contribute-form";

export const metadata: Metadata = { title: "Share your contribution" };

export default function ContributePage() {
  return (
    <div className="app-shell flex flex-1 flex-col bg-gradient-to-b from-brand-50 via-white to-white">
      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+4rem)] sm:pt-12">
        <header className="enter mb-7 text-center">
          <Link href="/" aria-label="Home">
            <BrandLockup width={120} className="mx-auto h-auto" />
          </Link>
          <h1 className="mt-6 text-[26px] font-semibold tracking-tight">Share what you created</h1>
          <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
            Wrote a blog, posted on LinkedIn or X, or made a video about a meetup? Add the links to your passport.
          </p>
        </header>
        <div className="enter enter-2 sm:rounded-2xl sm:border sm:border-line sm:bg-white sm:p-6 sm:shadow-[0_1px_2px_rgba(11,31,58,0.04),0_8px_24px_-12px_rgba(0,114,229,0.18)]">
          <ContributeForm />
        </div>
        <p className="enter enter-3 mt-6 text-center text-sm">
          <Link href="/guide" className="font-medium text-brand-600 underline-offset-4 hover:underline">
            How the passport works
          </Link>
        </p>
      </main>
    </div>
  );
}
