import Link from "next/link";
import { Suspense } from "react";
import { DeskNav, MobileTabBar } from "@/components/desk-nav";
import { BrandMark } from "@/components/brand";
import { PageTransition } from "@/components/page-transition";
import { LiveUpdates } from "@/components/live-updates";
import { PrinterProvider } from "@/components/print/printer-provider";
import { ToastProvider } from "@/components/toast";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";
import { signOutAction } from "../actions";
import { lookupAdmin } from "@/lib/data";

/** Rendered per request, so local mode (DEMO_MODE) can be switched at `next start` without a rebuild. */
async function SessionStatus() {
  const r = await lookupAdmin();
  if (r.status !== "ok") return null;
  const demo = r.context.demo;
  return (
    <>
      {demo && (
        <span className="badge hidden bg-amber-50 text-amber-800 ring-1 ring-amber-200 sm:inline-flex" title="No Supabase configured: data is stored in .data/ on this computer">
          Local mode
        </span>
      )}
      <span className="hidden max-w-[200px] truncate text-xs text-muted lg:inline">{r.context.user.email}</span>
      <LiveUpdates demo={demo} url={SUPABASE_URL} anonKey={SUPABASE_PUBLISHABLE_KEY} />
    </>
  );
}

async function TabBar() {
  const r = await lookupAdmin();
  if (r.status !== "ok") return null;
  return <MobileTabBar signOut={signOutAction} demo={r.context.demo} />;
}

export default function DeskLayout({ children }: LayoutProps<"/admin">) {
  return (
    <ToastProvider>
    <PrinterProvider>
      <div className="flex min-h-full flex-1 flex-col bg-white">
        <div className="no-print h-1 bg-brand-500" aria-hidden />
        <header className="no-print sticky top-0 z-30 border-b border-line bg-white">
          <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4 sm:px-6 md:gap-6">
            <Link href="/admin" className="flex items-center gap-2.5 text-sm font-semibold tracking-tight">
              <BrandMark size={28} priority />
              <span className="leading-tight whitespace-nowrap">
                Registration desk
                <span className="block text-[11px] font-medium text-brand-600">CNCG New Delhi</span>
              </span>
            </Link>
            <Suspense fallback={<nav className="h-8" />}>
              <DeskNav />
            </Suspense>
            <div className="ml-auto flex items-center gap-4">
              <Suspense fallback={null}>
                <SessionStatus />
              </Suspense>
              <form action={signOutAction} className="hidden md:block">
                <button className="btn-ghost btn-sm text-muted">Sign out</button>
              </form>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] min-w-0 flex-1 px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:px-6 md:py-8">
          <PageTransition>
            <div className="enter">{children}</div>
          </PageTransition>
        </main>
        <Suspense fallback={null}>
          <TabBar />
        </Suspense>
      </div>
    </PrinterProvider>
    </ToastProvider>
  );
}
