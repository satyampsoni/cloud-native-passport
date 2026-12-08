/** Runtime configuration. Server-only values are read lazily so they never reach client bundles. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/**
 * Demo mode uses in-memory mock data and skips authentication. It is on when DEMO_MODE=true,
 * or automatically in development when Supabase is not configured. It is never enabled
 * implicitly in production, so a misconfigured deployment fails closed.
 */
export const isDemoMode =
  process.env.DEMO_MODE === "true" || (!hasSupabase && process.env.NODE_ENV !== "production");

export const isConfigured = isDemoMode || hasSupabase;

export function serviceRoleKey(): string {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) is not set");
  return key;
}
