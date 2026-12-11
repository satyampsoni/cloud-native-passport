"use server";

import { getPublicRepo } from "@/lib/data";
import { checkPhoto } from "@/lib/images";
import { validateRegistration, type FieldErrors } from "@/lib/validation";

export type RegisterState =
  | { status: "idle" }
  | { status: "error"; errors: FieldErrors }
  | { status: "created"; passportNumber: string; qrCode: string; name: string; photoSaved: boolean }
  | { status: "duplicate" };

export async function registerAction(_prev: RegisterState, form: FormData): Promise<RegisterState> {
  const { data, errors } = validateRegistration({
    givenName: form.get("givenName"),
    surname: form.get("surname"),
    email: form.get("email"),
    organisation: "", // no longer asked at registration
    homeProject: form.get("homeProject"),
  }, { requireProject: true });
  const photo = await checkPhoto(form.get("photo") as File | null);
  if (photo && !photo.ok) errors.photo = photo.error;
  if (Object.keys(errors).length) return { status: "error", errors };

  try {
    const result = await getPublicRepo().register(data, photo?.ok ? { bytes: photo.bytes, type: photo.type } : null);
    if (result.result === "duplicate") return { status: "duplicate" };
    return {
      status: "created",
      passportNumber: result.passportNumber,
      qrCode: result.qrCode,
      name: [result.givenName, result.surname].filter(Boolean).join(" "),
      photoSaved: result.photoSaved,
    };
  } catch (e) {
    console.error("[register]", e);
    return { status: "error", errors: { form: "Something went wrong. Please try again or ask at the registration desk." } };
  }
}
