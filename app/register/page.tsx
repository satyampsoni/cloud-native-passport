import type { Metadata } from "next";
import Link from "next/link";
import { BrandLockup } from "@/components/brand";
import { RegisterForm } from "./register-form";
import { GitHubIcon } from "@/components/github-corner";
import { FEEDBACK_URL } from "@/lib/site";
import { RewardsTeaser } from "@/components/rewards-teaser";

export const metadata: Metadata = { title: "Get your passport" };

export default function RegisterPage() {
  return (
    <div className="app-shell flex flex-1 flex-col bg-gradient-to-b from-brand-50 via-white to-white">
      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+7rem)] sm:pt-12 sm:pb-24">
        <header className="enter mb-7 text-center">
          <BrandLockup width={132} className="mx-auto h-auto" />
          <h1 className="mt-6 text-[26px] font-semibold tracking-tight">Get your Community Passport</h1>
          <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
            Fill in your details. Your passport sticker is issued at the community desk.
          </p>
          <Link
            href="/guide"
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
          >
            <span aria-hidden>🎁</span> Collect stamps, unlock rewards <span aria-hidden>→</span>
          </Link>
        </header>
        <div className="enter enter-2 sm:rounded-2xl sm:border sm:border-line sm:bg-white sm:p-6 sm:shadow-[0_1px_2px_rgba(11,31,58,0.04),0_8px_24px_-12px_rgba(0,114,229,0.18)]">
          <RegisterForm />
        </div>
        <div className="enter enter-3 mt-8">
          <RewardsTeaser />
        </div>
        <p className="enter enter-3 mt-8 text-center text-xs leading-relaxed text-muted">
          Your details are used only to issue your passport at Cloud Native New Delhi events and are visible only to
          the organising team.
        </p>
        <p className="enter enter-3 mt-4 text-center text-sm">
          <Link href="/guide" className="font-medium text-brand-600 underline-offset-4 hover:text-brand-700 hover:underline">
            How the passport works
          </Link>
        </p>
        <p className="enter enter-3 mt-3 flex items-center justify-center gap-1.5 text-sm text-muted">
          Have feedback?
          <a
            href={FEEDBACK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-brand-600 underline-offset-4 transition-colors hover:text-brand-700 hover:underline"
          >
            <GitHubIcon size={15} />
            GitHub
          </a>
        </p>
      </main>
    </div>
  );
}
