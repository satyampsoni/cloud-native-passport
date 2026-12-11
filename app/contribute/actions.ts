"use server";

import { getPublicRepo } from "@/lib/data";
import { checkLink, isKind, MAX_LINKS_PER_SUBMISSION, type ContributionKind } from "@/lib/contributions";
import { cleanText } from "@/lib/validation";

export type ContributeState =
  | { status: "idle" }
  | { status: "error"; message: string; linkErrors?: Record<number, string> }
  | { status: "done"; added: number; duplicates: number; givenName: string };

const PASSPORT_RE = /^DELK8S\d{6}$/;

export async function contributeAction(_prev: ContributeState, form: FormData): Promise<ContributeState> {
  const passportNumber = cleanText(form.get("passportNumber")).toUpperCase().replace(/\s+/g, "");
  const email = cleanText(form.get("email"));
  if (!PASSPORT_RE.test(passportNumber)) return { status: "error", message: "Enter your passport number, like DELK8S000123." };
  if (!email) return { status: "error", message: "Enter the email you registered with." };

  const kinds = form.getAll("kind");
  const urls = form.getAll("url");
  const links: { kind: ContributionKind; url: string; key: string }[] = [];
  const linkErrors: Record<number, string> = {};
  const seen = new Set<string>();
  for (let i = 0; i < Math.min(urls.length, MAX_LINKS_PER_SUBMISSION); i++) {
    const raw = typeof urls[i] === "string" ? (urls[i] as string) : "";
    if (!raw.trim()) continue;
    const kind = kinds[i];
    const check = checkLink(raw);
    if (!check.ok) linkErrors[i] = check.error;
    else if (!isKind(kind)) linkErrors[i] = "Choose what kind of link this is.";
    else if (!seen.has(check.key)) {
      seen.add(check.key);
      links.push({ kind, url: check.url, key: check.key });
    }
  }
  if (Object.keys(linkErrors).length) return { status: "error", message: "Check the highlighted links.", linkErrors };
  if (!links.length) return { status: "error", message: "Add at least one link." };

  try {
    const res = await getPublicRepo().submitContributions(passportNumber, email, links);
    if (res.result === "not-found")
      return { status: "error", message: "We couldn't match that passport number and email. Use the email you registered with." };
    if (res.result === "not-issued")
      return { status: "error", message: "Your passport hasn't been issued yet. Collect your passport sticker at the registration desk, then add your links." };
    if (res.result === "unavailable") return { status: "error", message: "Sharing links isn't open yet. Please try again soon." };
    return { status: "done", added: res.added, duplicates: res.duplicates, givenName: res.givenName };
  } catch (e) {
    console.error("[contribute]", e);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}
