/** Links attendees share about the meetups they attended. */
export const CONTRIBUTION_KINDS = [
  { id: "blog", label: "Blog post" },
  { id: "video", label: "Video" },
  { id: "linkedin", label: "LinkedIn post" },
  { id: "twitter", label: "X / Twitter post" },
  { id: "other", label: "Other" },
] as const;
export type ContributionKind = (typeof CONTRIBUTION_KINDS)[number]["id"];
export const KIND_LABEL: Record<ContributionKind, string> = Object.fromEntries(CONTRIBUTION_KINDS.map((k) => [k.id, k.label])) as Record<
  ContributionKind,
  string
>;
export const MAX_LINKS_PER_SUBMISSION = 10;
export const URL_MAX = 500;

export function isKind(v: unknown): v is ContributionKind {
  return typeof v === "string" && CONTRIBUTION_KINDS.some((k) => k.id === v);
}

/** Best guess of the kind from the address, used to preselect the type as people paste links. */
export function guessKind(url: string): ContributionKind | null {
  const host = hostOf(url);
  if (!host) return null;
  if (host.endsWith("linkedin.com") || host === "lnkd.in") return "linkedin";
  if (host === "x.com" || host.endsWith("twitter.com") || host === "t.co") return "twitter";
  if (host.endsWith("youtube.com") || host === "youtu.be" || host.endsWith("vimeo.com") || host.endsWith("loom.com")) return "video";
  if (/(^|\.)(medium\.com|dev\.to|hashnode\.dev|hashnode\.com|substack\.com|blogspot\.com|wordpress\.com)$/.test(host)) return "blog";
  return null;
}

function hostOf(url: string): string | null {
  try {
    return new URL(url.trim()).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

export type LinkCheck = { ok: true; url: string; key: string } | { ok: false; error: string };

/** Accepts public http(s) links (not GitHub) and returns a canonical form used to spot duplicates. */
export function checkLink(raw: string): LinkCheck {
  let text = raw.trim();
  if (!text) return { ok: false, error: "Paste a link." };
  if (!/^https?:\/\//i.test(text)) text = "https://" + text;
  if (text.length > URL_MAX) return { ok: false, error: "That link is too long." };
  let u: URL;
  try {
    u = new URL(text);
  } catch {
    return { ok: false, error: "That doesn't look like a link." };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, error: "Use a web link (https://…)." };
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (!host.includes(".") || host === "localhost" || /^[\d.]+$/.test(host)) return { ok: false, error: "Use a public web link." };
  if (host === "github.com" || host.endsWith(".github.com") || host === "gist.github.com") {
    return { ok: false, error: "GitHub links aren't counted here. Share a blog, video or social post instead." };
  }
  u.hash = "";
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|si$|igshid)/i.test(k)) u.searchParams.delete(k);
  const url = u.toString();
  const key = (host + u.pathname.replace(/\/+$/, "") + (u.search || "")).toLowerCase();
  return { ok: true, url, key };
}
