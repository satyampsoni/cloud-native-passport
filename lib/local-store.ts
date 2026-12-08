import "server-only";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Local-mode persistence: a JSON file in .data/ so registrations, print history and
 * templates survive restarts on the desk laptop. Disabled on Vercel (read-only, ephemeral
 * filesystem) and in tests.
 */
const DIR = join(process.cwd(), ".data");
export const persistenceEnabled = !process.env.VERCEL && !process.env.VITEST && process.env.LOCAL_PERSIST !== "false";

export function readJson<T>(name: string): T | null {
  if (!persistenceEnabled) return null;
  try {
    const file = join(DIR, name);
    return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;
  } catch (e) {
    console.error(`[local-store] could not read ${name}:`, e);
    return null;
  }
}

export function writeJson(name: string, value: unknown) {
  if (!persistenceEnabled) return;
  try {
    mkdirSync(DIR, { recursive: true });
    const file = join(DIR, name);
    writeFileSync(file + ".tmp", JSON.stringify(value));
    renameSync(file + ".tmp", file); // atomic replace
  } catch (e) {
    console.error(`[local-store] could not write ${name}:`, e);
  }
}

// On globalThis: route handlers and pages can load separate copies of this module, and they
// must all sign and verify sessions with the same secret.
const g = globalThis as unknown as { __passportSecret?: string };
/** Stable per-installation secret for signing local sessions. */
export function localSecret(): string {
  if (g.__passportSecret) return g.__passportSecret;
  const stored = readJson<{ secret: string }>("secret.json");
  g.__passportSecret = stored?.secret ?? randomBytes(32).toString("hex");
  if (!stored) writeJson("secret.json", { secret: g.__passportSecret });
  return g.__passportSecret;
}
