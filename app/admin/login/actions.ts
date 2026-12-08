"use server";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/env";
import { checkLocalCredentials, startLocalSession } from "@/lib/local-auth";
import { createSessionClient } from "@/lib/supabase/server";

export async function signInAction(_prev: { error?: string; email?: string }, form: FormData): Promise<{ error?: string; email?: string }> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  if (isDemoMode) {
    if (!checkLocalCredentials(email, password)) {
      await new Promise((r) => setTimeout(r, 400)); // slow down guessing
      return { error: "Incorrect email or password.", email };
    }
    await startLocalSession(email.toLowerCase());
    redirect("/admin");
  }

  const db = await createSessionClient();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: "Incorrect email or password.", email };
  redirect("/admin");
}
