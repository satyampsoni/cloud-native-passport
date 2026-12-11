import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { isDemoMode } from "@/lib/env";
import { lookupAdmin } from "@/lib/data";
import { localCredentials } from "@/lib/local-auth";
import { LoginForm } from "./login-form";
import { BrandMark } from "@/components/brand";

export const metadata: Metadata = { title: "Desk sign in" };

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div className="flex flex-1 flex-col bg-gradient-to-b from-brand-50 via-white to-white">
    <main className="enter mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-16">
      <BrandMark size={48} className="mb-5" priority />
      <p className="text-[11px] font-semibold tracking-[0.18em] text-brand-600 uppercase">CNCG New Delhi · Registration desk</p>
      <h1 className="mt-2 mb-1 text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mb-6 text-sm text-muted">For Cloud Native New Delhi organisers.</p>
      <Suspense fallback={<LoginForm />}>
        <Content searchParams={searchParams as Promise<{ error?: string }>} />
      </Suspense>
    </main>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ error }, admin] = await Promise.all([searchParams, lookupAdmin()]);
  if (admin.status === "ok") redirect("/admin");
  // Checked per request (after lookupAdmin's connection()), so DEMO_MODE can be set at `next start`.
  if (admin.status === "unconfigured")
    return (
      <p className="text-sm text-muted">
        Supabase is not configured. Set the environment variables from <code>.env.example</code>, or set{" "}
        <code>DEMO_MODE=true</code> to run in local mode.
      </p>
    );
  const local = isDemoMode ? localCredentials() : null;
  return (
    <>
      {(error === "not-admin" || admin.status === "not-admin") && (
        <p className="mb-4 rounded-md bg-accent-soft px-3 py-2 text-sm text-accent">
          This account is not on the administrator list. Ask an organiser to add you.
        </p>
      )}
      <LoginForm defaultEmail={local?.usingDefaults ? local.email : ""} />
      {local && (
        <div className="mt-6 rounded-md border border-line bg-paper px-3 py-2.5 text-xs leading-relaxed text-muted">
          <p className="font-medium text-navy">Local mode</p>
          {local.usingDefaults ? (
            <p className="mt-1">
              Default account: <span className="font-mono text-navy">{local.email}</span> /{" "}
              <span className="font-mono text-navy">passport-desk</span>. Set <code>LOCAL_ADMIN_EMAIL</code> and{" "}
              <code>LOCAL_ADMIN_PASSWORD</code> in <code>.env.local</code> to change it.
            </p>
          ) : (
            <p className="mt-1">Sign in with the account set in <code>LOCAL_ADMIN_EMAIL</code> / <code>LOCAL_ADMIN_PASSWORD</code>.</p>
          )}
        </div>
      )}
    </>
  );
}
