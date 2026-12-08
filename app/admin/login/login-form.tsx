"use client";
import { useActionState, useState } from "react";
import { signInAction } from "./actions";

export function LoginForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const [state, action, pending] = useActionState(signInAction, {});
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" className="input" defaultValue={state.email ?? defaultEmail} required autoFocus />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="password" className="label">Password</label>
          <button type="button" className="text-xs text-muted hover:text-navy" onClick={() => setShow((s) => !s)}>
            {show ? "Hide" : "Show"}
          </button>
        </div>
        <input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" className="input" required />
      </div>
      {state.error && <p className="error-text text-sm" role="alert">{state.error}</p>}
      <button className="btn-primary h-10 w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
