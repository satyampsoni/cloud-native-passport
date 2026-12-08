export interface RegistrationInput {
  givenName: string;
  surname: string;
  email: string;
  organisation: string;
}

export type FieldErrors = Partial<Record<keyof RegistrationInput | "photo" | "form", string>>;

export const LIMITS = { name: 80, email: 254, organisation: 120 } as const;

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

export function validateRegistration(raw: Record<string, unknown>): {
  data: RegistrationInput;
  errors: FieldErrors;
} {
  const data: RegistrationInput = {
    givenName: cleanText(raw.givenName),
    surname: cleanText(raw.surname),
    email: cleanText(raw.email),
    organisation: cleanText(raw.organisation),
  };
  const errors: FieldErrors = {};
  if (!data.givenName) errors.givenName = "Enter your given name.";
  else if (data.givenName.length > LIMITS.name) errors.givenName = `Use at most ${LIMITS.name} characters.`;
  if (data.surname.length > LIMITS.name) errors.surname = `Use at most ${LIMITS.name} characters.`;
  if (!data.email) errors.email = "Enter your email address.";
  else if (data.email.length > LIMITS.email || !EMAIL_RE.test(data.email)) errors.email = "Enter a valid email address.";
  if (data.organisation.length > LIMITS.organisation)
    errors.organisation = `Use at most ${LIMITS.organisation} characters.`;
  return { data, errors };
}
