import { describe, expect, it } from "vitest";
import { checkLocalCredentials, createSessionToken, LOCAL_DEFAULT_EMAIL, LOCAL_DEFAULT_PASSWORD, verifySessionToken } from "@/lib/local-auth";

describe("local-mode sign-in", () => {
  it("accepts only the configured credentials (email case-insensitive)", () => {
    expect(checkLocalCredentials(LOCAL_DEFAULT_EMAIL.toUpperCase(), LOCAL_DEFAULT_PASSWORD)).toBe(true);
    expect(checkLocalCredentials(LOCAL_DEFAULT_EMAIL, "wrong")).toBe(false);
    expect(checkLocalCredentials("someone@else.org", LOCAL_DEFAULT_PASSWORD)).toBe(false);
    expect(checkLocalCredentials("", "")).toBe(false);
  });

  it("issues signed session tokens that verify", () => {
    const token = createSessionToken(LOCAL_DEFAULT_EMAIL);
    expect(verifySessionToken(token)).toEqual({ email: LOCAL_DEFAULT_EMAIL });
  });

  it("rejects tampered, forged and expired tokens", () => {
    const token = createSessionToken(LOCAL_DEFAULT_EMAIL);
    const [payload, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ e: LOCAL_DEFAULT_EMAIL, x: Date.now() + 1e9 })).toString("base64url");
    expect(verifySessionToken(`${forged}.${sig}`)).toBeNull();
    expect(verifySessionToken(`${payload}.x${sig.slice(1)}`)).toBeNull();
    expect(verifySessionToken("garbage")).toBeNull();
    expect(verifySessionToken(undefined)).toBeNull();
    expect(verifySessionToken(createSessionToken(LOCAL_DEFAULT_EMAIL, Date.now() - 13 * 3600_000))).toBeNull();
  });
});
