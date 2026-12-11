import Link from "next/link";
import { BrandLockup } from "@/components/brand";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-brand-50 via-white to-white px-6 py-16 text-center">
      <BrandLockup width={168} className="enter h-auto" />
      <h1 className="enter enter-1 mt-8 text-3xl font-semibold tracking-tight sm:text-4xl">Community Passport</h1>
      <p className="enter enter-2 mt-3 max-w-md text-[15px] leading-relaxed text-muted">
        Register once and collect your personalised Cloud Native Passport sticker at the registration desk.
      </p>
      <div className="enter enter-3 mt-8 flex gap-3">
        <Link href="/register" className="btn-primary h-11 px-6">Get your passport</Link>
        <Link href="/admin" className="btn-secondary h-11 px-5">Organiser desk</Link>
      </div>
      <p className="enter enter-3 mt-6 flex gap-4 text-sm font-medium">
        <Link href="/guide" className="text-brand-600 underline-offset-4 hover:underline">How the passport works</Link>
        <Link href="/contribute" className="text-brand-600 underline-offset-4 hover:underline">Share your links</Link>
      </p>
    </main>
  );
}
