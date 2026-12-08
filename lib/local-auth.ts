import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { localSecret } from "@/lib/local-store";

/**
 * Sign-in for local mode (no Supabase). One administrator account configured with
 * LOCAL_ADMIN_EMAIL / LOCAL_ADMIN_PASSWORD. The session is an HMAC-signed, httpOnly cookie.
 * With Supabase configured, Supabase Auth is used instead and this module is unused.
 */
export const LOCAL_SESSION_COOKIE = "passport_local_session";
const SESSION_HOURS = 12;

export const LOCAL_DEFAULT_EMAIL = "admin@cncg.local";
export const LOCAL_DEFAULT_PASSWORD = "passport-desk";

export function localCredentials() {
  return {
    email: (process.env.LOCAL_ADMIN_EMAIL || LOCAL_DEFAULT_EMAIL).trim().toLowerCase(),
    password: process.env.LOCAL_ADMIN_PASSWORD || LOCAL_DEFAULT_PASSWORD,
    usingDefaults: !process.env.LOCAL_ADMIN_PASSWORD,
  };
}

function secret(): string {
  return process.env.LOCAL_SESSION_SECRET || localSecret();
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  // Compare against same-length buffers so timing does not reveal the length.
  if (ab.length !== bb.length) {
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

export function checkLocalCredentials(email: string, password: string): boolean {
  const c = localCredentials();
  const okEmail = safeEqual(email.trim().toLowerCase(), c.email);
  const okPassword = safeEqual(password, c.password);
  return okEmail && okPassword;
}

export function createSessionToken(email: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ e: email, x: now + SESSION_HOURS * 3600_000, n: randomBytes(8).toString("hex") })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()): { email: string } | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { e: string; x: number };
    if (typeof data.e !== "string" || typeof data.x !== "number" || data.x < now) return null;
    if (data.e !== localCredentials().email) return null; // credentials changed → sessions invalid
    return { email: data.e };
  } catch {
    return null;
  }
}

export async function startLocalSession(email: string) {
  (await cookies()).set(LOCAL_SESSION_COOKIE, createSessionToken(email), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function currentLocalSession() {
  return verifySessionToken((await cookies()).get(LOCAL_SESSION_COOKIE)?.value);
}

export async function endLocalSession() {
  (await cookies()).delete(LOCAL_SESSION_COOKIE);
}
