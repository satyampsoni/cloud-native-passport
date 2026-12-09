import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hasSupabase, isConfigured, isDemoMode } from "@/lib/env";
import { createServiceClient, createSessionClient } from "@/lib/supabase/server";
import { demoRepo } from "./demo-repo";
import { currentLocalSession } from "@/lib/local-auth";
import { supabaseAdminRepo, supabasePublicRepo } from "./supabase-repo";
import type { AdminRepo, PublicRepo } from "./types";

export function getPublicRepo(): PublicRepo {
  if (isDemoMode) return demoRepo;
  if (!hasSupabase) throw new Error("The application is not configured. See README → Supabase setup.");
  return supabasePublicRepo(createServiceClient());
}

export interface AdminContext {
  repo: AdminRepo;
  user: { id: string; email: string };
  demo: boolean;
}

export type AdminLookup =
  | { status: "ok"; context: AdminContext }
  | { status: "signed-out" }
  | { status: "not-admin"; email: string }
  | { status: "unconfigured" };

/**
 * Resolves the signed-in administrator. Authorisation is checked against admin_users.
 * Cached per request: the layout, the tab bar and the page all ask, but it runs once.
 */
export const lookupAdmin = cache(async function lookupAdmin(): Promise<AdminLookup> {
  // Admin data is per-request and must never be prerendered into static HTML.
  await connection();
  if (isDemoMode) {
    const session = await currentLocalSession();
    if (!session) return { status: "signed-out" };
    return { status: "ok", context: { repo: demoRepo, user: { id: "local-admin", email: session.email }, demo: true } };
  }
  if (!isConfigured) return { status: "unconfigured" };
  const db = await createSessionClient();
  // getClaims verifies the session JWT locally against the project's signing keys (ES256),
  // instead of a round trip to Supabase Auth on every request.
  const { data, error } = await db.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { status: "signed-out" };
  const id = claims.sub;
  const email = typeof claims.email === "string" ? claims.email : "";
  const { data: admin } = await db.from("admin_users").select("user_id").eq("user_id", id).maybeSingle();
  if (!admin) return { status: "not-admin", email };
  return {
    status: "ok",
    context: { repo: supabaseAdminRepo(db), user: { id, email }, demo: false },
  };
});

/** For pages and server actions: redirects to the login page unless the caller is an administrator. */
export async function requireAdmin(): Promise<AdminContext> {
  const r = await lookupAdmin();
  if (r.status === "ok") return r.context;
  redirect(r.status === "not-admin" ? "/admin/login?error=not-admin" : "/admin/login");
}

/** For route handlers: returns null instead of redirecting. */
export async function adminOrNull(): Promise<AdminContext | null> {
  const r = await lookupAdmin();
  return r.status === "ok" ? r.context : null;
}
