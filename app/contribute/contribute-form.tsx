"use client";
import { startTransition, useActionState, useState, useSyncExternalStore } from "react";
import { contributeAction, type ContributeState } from "./actions";
import { CONTRIBUTION_KINDS, guessKind, MAX_LINKS_PER_SUBMISSION, URL_MAX, type ContributionKind } from "@/lib/contributions";

type Row = { id: number; kind: ContributionKind | ""; url: string };
let nextId = 1;
const newRow = (): Row => ({ id: nextId++, kind: "", url: "" });

const noop = () => () => {};
/** The passport number saved on this device at registration, if any. */
function savedNumber(): string {
  try {
    const m = JSON.parse(localStorage.getItem("passport.mine") ?? "null");
    return typeof m?.passportNumber === "string" ? m.passportNumber : "";
  } catch {
    return "";
  }
}

export function ContributeForm() {
  const [state, action, pending] = useActionState<ContributeState, FormData>(contributeAction, { status: "idle" });
  const [rows, setRows] = useState<Row[]>(() => [newRow()]);
  const [round, setRound] = useState(0);
  const saved = useSyncExternalStore(noop, savedNumber, () => "");
  // Controlled, so a failed submission doesn't clear what was typed.
  const [number, setNumber] = useState<string | null>(null);
  const [email, setEmail] = useState("");

  if (state.status === "done" && round === 0) {
    return (
      <div role="status" className="enter text-center">
        <span className="pop mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path className="draw" d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <p className="mt-4 text-xl font-semibold">Thank you, {state.givenName}!</p>
        <p className="mt-1 text-sm text-muted">
          {state.added > 0
            ? `${state.added} ${state.added === 1 ? "link was" : "links were"} added to your passport.`
            : "Those links were already on your passport."}
          {state.added > 0 && state.duplicates > 0 && ` ${state.duplicates} ${state.duplicates === 1 ? "was" : "were"} already there.`}
        </p>
        <button
          type="button"
          className="btn-secondary mt-6 h-12 w-full"
          onClick={() => {
            setRows([newRow()]);
            setRound((r) => r + 1);
          }}
        >
          Add more links
        </button>
      </div>
    );
  }

  const linkErrors = state.status === "error" ? (state.linkErrors ?? {}) : {};
  const setRow = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <form
      // onSubmit rather than action={…}: React resets a form after an action, which would clear the link types.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setRound(0);
        startTransition(() => action(fd));
      }}
      className="space-y-5"
      key={round}
    >
      {state.status === "error" && (
        <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-accent" role="alert">
          {state.message}
        </p>
      )}
      <div>
        <label htmlFor="passportNumber" className="label">Passport number</label>
        <input
          id="passportNumber"
          name="passportNumber"
          className="input font-mono uppercase"
          placeholder="DELK8S000123"
          value={number ?? saved}
          onChange={(e) => setNumber(e.target.value)}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={14}
          required
        />
      </div>
      <div>
        <label htmlFor="email" className="label">Email you registered with</label>
        <input id="email" name="email" type="email" inputMode="email" autoCapitalize="none" autoComplete="email" className="input" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>

      <fieldset className="space-y-3">
        <legend className="label">Your links</legend>
        {rows.map((r, i) => (
          <div key={r.id} className="rounded-xl border border-line bg-white p-3">
            <div className="flex gap-2">
              <select
                name="kind"
                aria-label="Type of link"
                className="input w-auto shrink-0 pr-8"
                value={r.kind}
                onChange={(e) => setRow(r.id, { kind: e.target.value as ContributionKind })}
                required
              >
                <option value="" disabled>
                  Type
                </option>
                {CONTRIBUTION_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
              {rows.length > 1 && (
                <button
                  type="button"
                  className="btn-ghost btn-sm ml-auto text-muted"
                  onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                  aria-label={`Remove link ${i + 1}`}
                >
                  Remove
                </button>
              )}
            </div>
            <input
              name="url"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="input mt-2"
              placeholder="https://…"
              maxLength={URL_MAX}
              value={r.url}
              aria-label={`Link ${i + 1}`}
              aria-invalid={Boolean(linkErrors[i])}
              onChange={(e) => {
                const url = e.target.value;
                setRow(r.id, { url, ...(r.kind ? {} : { kind: guessKind(url) ?? "" }) });
              }}
              required
            />
            {linkErrors[i] && <p className="error-text">{linkErrors[i]}</p>}
          </div>
        ))}
        {rows.length < MAX_LINKS_PER_SUBMISSION && (
          <button type="button" className="btn-secondary w-full" onClick={() => setRows((rs) => [...rs, newRow()])}>
            + Add another link
          </button>
        )}
        <p className="hint">Blog posts, videos, LinkedIn and X posts, or anything else you published about a meetup. GitHub links aren&apos;t counted here.</p>
      </fieldset>

      <button type="submit" className="btn-primary h-12 w-full text-[15px]" disabled={pending}>
        {pending ? "Adding…" : "Add to my passport"}
      </button>
    </form>
  );
}
