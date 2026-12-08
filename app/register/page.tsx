import type { Metadata } from "next";
import { BrandLockup, BrandMark } from "@/components/brand";
import { RegisterForm } from "./register-form";
import { GitHubIcon } from "@/components/github-corner";
import { FEEDBACK_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Get your passport" };

export default function RegisterPage() {
  return (
    <div className="app-shell flex flex-1 flex-col bg-white sm:bg-gradient-to-b sm:from-brand-50 sm:via-white sm:to-white">
      {/* Phones: a slim app bar instead of the big header. */}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-2.5 border-b border-line bg-white/90 px-5 pt-[env(safe-area-inset-top)] backdrop-blur sm:hidden">
        <BrandMark size={26} priority />
        <span className="text-[15px] leading-tight font-semibold tracking-tight">
          Community Passport
          <span className="block text-[11px] font-medium text-brand-600">Cloud Native New Delhi</span>
        </span>
      </div>
      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+7rem)] sm:pt-12 sm:pb-24">
        <header className="enter mb-7 hidden text-center sm:block">
          <BrandLockup width={132} className="mx-auto h-auto" />
          <h1 className="mt-6 text-[26px] font-semibold tracking-tight">Get your Community Passport</h1>
          <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
            Fill in your details. Your passport sticker is issued at the community desk.
          </p>
        </header>
        <div className="enter enter-2 sm:rounded-2xl sm:border sm:border-line sm:bg-white sm:p-6 sm:shadow-[0_1px_2px_rgba(11,31,58,0.04),0_8px_24px_-12px_rgba(0,114,229,0.18)]">
          <RegisterForm />
        </div>
        <p className="enter enter-3 mt-8 text-center text-xs leading-relaxed text-muted">
          Your details are used only to issue your passport at Cloud Native New Delhi events and are visible only to
          the organising team.
        </p>
        <p className="enter enter-3 mt-4 flex items-center justify-center gap-1.5 text-sm text-muted">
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
