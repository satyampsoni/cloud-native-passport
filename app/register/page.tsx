import type { Metadata } from "next";
import { BrandLockup } from "@/components/brand";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Get your passport" };

export default function RegisterPage() {
  return (
    <div className="flex flex-1 flex-col bg-gradient-to-b from-brand-50 via-white to-white">
      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-8 pb-16 sm:pt-12">
        <header className="enter mb-7 text-center">
          <BrandLockup width={132} className="mx-auto h-auto" />
          <h1 className="mt-6 text-[26px] font-semibold tracking-tight">Get your Community Passport</h1>
          <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
            Fill in your details. Your passport sticker is issued at the community desk.
          </p>
        </header>
        <div className="enter enter-2 rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgba(11,31,58,0.04),0_8px_24px_-12px_rgba(0,114,229,0.18)] sm:p-6">
          <RegisterForm />
        </div>
        <p className="enter enter-3 mt-8 text-center text-xs leading-relaxed text-muted">
          Your details are used only to issue your passport at Cloud Native New Delhi events and are visible only to
          the organising team.
        </p>
      </main>
    </div>
  );
}
