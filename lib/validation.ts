import { canonicalHomeProject } from "./home-projects";

export interface RegistrationInput {
  givenName: string;
  surname: string;
  email: string;
  organisation: string;
  /** The project the attendee works with, printed on the passport (required at registration). */
  homeProject?: string;
}

export type FieldErrors = Partial<Record<keyof RegistrationInput | "photo" | "form", string>>;

export const LIMITS = { name: 80, email: 254, organisation: 120, project: 30 } as const;

/** Trim, collapse internal whitespace and NFC-normalise, without changing spelling or case. */
export function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFC")
    .replace(/[\x00-\x1F\x7F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The key used for duplicate detection: trimmed and lower-cased. */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

// Pragmatic check: something@domain.tld, no spaces. Real verification is out of scope.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateRegistration(raw: Record<string, unknown>, opts: { requireProject?: boolean } = {}): {
  data: RegistrationInput;
  errors: FieldErrors;
} {
  const data: RegistrationInput = {
    givenName: cleanText(raw.givenName),
    surname: cleanText(raw.surname),
    email: cleanText(raw.email),
    organisation: cleanText(raw.organisation),
    homeProject: cleanText(raw.homeProject),
  };
  const errors: FieldErrors = {};
  if (!data.givenName) errors.givenName = "Enter your given name.";
  else if (data.givenName.length > LIMITS.name) errors.givenName = `Use at most ${LIMITS.name} characters.`;
  if (data.surname.length > LIMITS.name) errors.surname = `Use at most ${LIMITS.name} characters.`;
  if (!data.email) errors.email = "Enter your email address.";
  else if (data.email.length > LIMITS.email || !EMAIL_RE.test(data.email)) errors.email = "Enter a valid email address.";
  // Whatever the attendee writes is printed; known projects just get their usual spelling.
  if (data.homeProject) data.homeProject = canonicalHomeProject(data.homeProject) ?? data.homeProject;
  if (opts.requireProject && !data.homeProject) errors.homeProject = "Enter the project you work with.";
  else if ((data.homeProject ?? "").length > LIMITS.project) errors.homeProject = `Use at most ${LIMITS.project} characters.`;
  if (data.organisation.length > LIMITS.organisation)
    errors.organisation = `Use at most ${LIMITS.organisation} characters.`;
  return { data, errors };
}

export const EVENT_NAME_MAX = 120;

export function validateEvent(raw: Record<string, unknown>): { data: { name: string; eventDate: string }; errors: { name?: string; eventDate?: string } } {
  const data = { name: cleanText(raw.name), eventDate: cleanText(raw.eventDate) };
  const errors: { name?: string; eventDate?: string } = {};
  if (!data.name) errors.name = "Enter the event name.";
  else if (data.name.length > EVENT_NAME_MAX) errors.name = `Use at most ${EVENT_NAME_MAX} characters.`;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data.eventDate);
  const valid = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toISOString().startsWith(data.eventDate);
  if (!valid) errors.eventDate = "Pick the event date.";
  return { data, errors };
}
