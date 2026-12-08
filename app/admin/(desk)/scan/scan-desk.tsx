"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { addToEventAction, lookupPassportAction, type ScannedAttendee } from "@/app/admin/actions";
import { EventPicker } from "@/components/events/event-picker";
import { QrScanner } from "@/components/events/qr-scanner";
import { Spinner } from "@/components/spinner";
import { PassportBadge } from "@/components/status-badge";
import { useToast } from "@/components/toast";
import { formatEventDate } from "@/lib/dates";
import type { EventRow } from "@/lib/data/types";

const EVENT_KEY = "passport.scanEvent";
const noop = () => () => {};

export function ScanDesk({ events: initialEvents, today, initialScan }: { events: EventRow[]; today: string; initialScan: string | null }) {
  const [events, setEvents] = useState(initialEvents);
  // The event chosen on this device is remembered; otherwise the newest event.
  const saved = useSyncExternalStore(noop, () => localStorage.getItem(EVENT_KEY), () => null);
  const [picked, setPicked] = useState<string | null>(null);
  const eventId = [picked, saved].find((id) => id && events.some((e) => e.id === id)) ?? events[0]?.id ?? null;
  const [result, setResult] = useState<ScannedAttendee | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [looking, startLookup] = useTransition();
  const [adding, startAdd] = useTransition();
  const toast = useToast();
  const event = events.find((e) => e.id === eventId) ?? null;
  const addButton = useRef<HTMLButtonElement>(null);

  const chooseEvent = (id: string) => {
    setPicked(id);
    localStorage.setItem(EVENT_KEY, id);
  };

  const lookup = useCallback((text: string) => {
    setError(null);
    startLookup(async () => {
      const res = await lookupPassportAction(text);
      if (res.ok) {
        setResult(res.attendee);
        setManual("");
      } else {
        setResult(null);
        setError(res.error);
      }
    });
  }, []);

  const started = useRef(false);
  useEffect(() => {
    if (initialScan && !started.current) {
      started.current = true;
      lookup(initialScan);
    }
  }, [initialScan, lookup]);

  // On a phone the result card is below the camera: bring it into view, then focus the Add button.
  const resultBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!result && !error) return;
    if (window.matchMedia("(max-width: 1023px)").matches) resultBox.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (result) addButton.current?.focus({ preventScroll: true });
  }, [result, error]);
  const next = () => {
    setResult(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const already = Boolean(result && event && result.events.some((e) => e.id === event.id));

  const add = () => {
    if (!result || !event) return;
    startAdd(async () => {
      const res = await addToEventAction(result.attendeeId, event.id);
      if (res.result === "not-found") return toast("That attendee or event no longer exists.", "error");
      setResult({ ...result, events: res.events });
      setEvents((list) => list.map((e) => (e.id === event.id && res.result === "added" ? { ...e, attendeeCount: e.attendeeCount + 1 } : e)));
      toast(res.result === "added" ? `${result.givenName} added to ${event.name}` : `${result.givenName} was already added`);
    });
  };

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-6">
      <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Scan passports</h1>
            <p className="mt-1 hidden text-sm text-muted sm:block">Point the camera at the QR code on a passport sticker.</p>
          </div>
          {event && (
            <p className="text-sm text-muted">
              <span className="font-semibold text-navy tabular-nums">{event.attendeeCount}</span> checked in to {event.name}
            </p>
          )}
        </div>
        <div className="mt-4">
          <QrScanner active={!result && !looking} onScan={lookup} />
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) lookup(manual);
          }}
        >
          <input
            className="input font-mono uppercase"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="Or type a passport number, e.g. DELK8S000012"
            aria-label="Passport number"
            autoCapitalize="characters"
            spellCheck={false}
          />
          <button className="btn-secondary shrink-0" disabled={looking || !manual.trim()}>Look up</button>
        </form>
      </div>

      <div className="order-first rounded-2xl border border-line p-4 lg:order-none lg:col-start-2 lg:row-start-1">
          <EventPicker
            events={events}
            value={eventId}
            onChange={chooseEvent}
            today={today}
            onCreated={(e) => {
              setEvents((list) => [e, ...list.filter((x) => x.id !== e.id)].sort((a, b) => b.eventDate.localeCompare(a.eventDate) || b.createdAt.localeCompare(a.createdAt)));
              chooseEvent(e.id);
            }}
          />
      </div>

        <div aria-live="polite" ref={resultBox} className="scroll-mt-20 lg:col-start-2 lg:row-start-2">
          {looking && (
            <div className="flex h-48 items-center justify-center gap-2 rounded-2xl border border-line text-sm text-muted">
              <Spinner /> Looking up passport…
            </div>
          )}
          {!looking && error && (
            <div className="enter rounded-2xl border border-accent/30 bg-accent-soft p-5">
              <p className="font-medium text-accent">{error}</p>
              <button className="btn-secondary btn-sm mt-3" onClick={next}>Scan again</button>
            </div>
          )}
          {!looking && !error && !result && (
            <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-line px-6 text-center text-sm text-muted">
              <p className="font-medium text-navy">Waiting for a passport</p>
              <p className="mt-1">The attendee&apos;s details and the events they&apos;ve attended will appear here.</p>
            </div>
          )}
          {!looking && result && (
            <div className="enter rounded-2xl border border-line bg-white p-5 shadow-[0_8px_24px_-12px_rgba(0,114,229,0.25)]">
              <div className="flex gap-4">
                <div className="flex h-[88px] w-[70px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-paper text-[10px] tracking-widest text-muted uppercase">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {result.photoUrl ? <img src={result.photoUrl} alt="" className="size-full object-cover" /> : "No photo"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-lg leading-tight font-semibold break-words">{[result.givenName, result.surname].filter(Boolean).join(" ")}</p>
                  <p className="mt-1 font-mono text-sm tracking-wide text-brand-600">{result.passportNumber}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <PassportBadge status={result.status} />
                    {result.organisation && <span className="truncate text-xs text-muted">{result.organisation}</span>}
                  </div>
                </div>
              </div>

              {event ? (
                already ? (
                  <p className="mt-5 flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-50 text-[15px] font-medium text-emerald-700 ring-1 ring-emerald-200">
                    ✓ Already in {event.name}
                  </p>
                ) : (
                  <button ref={addButton} className="btn-primary mt-5 h-12 w-full text-[15px]" onClick={add} disabled={adding}>
                    {adding ? <span className="inline-flex items-center gap-2"><Spinner /> Adding…</span> : <>Add to {event.name}</>}
                  </button>
                )
              ) : (
                <p className="mt-5 rounded-xl bg-paper px-3 py-2 text-sm text-muted">Create an event above to check people in.</p>
              )}

              <div className="mt-5">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">Events attended ({result.events.length})</p>
                {result.events.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">None yet.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-line rounded-lg border border-line text-sm">
                    {result.events.map((e) => (
                      <li key={e.id} className={`flex items-center justify-between gap-3 px-3 py-2 ${e.id === eventId ? "bg-brand-50" : ""}`}>
                        <span className="min-w-0 truncate font-medium">{e.name}</span>
                        <span className="shrink-0 text-xs text-muted tabular-nums">{formatEventDate(e.eventDate)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-5 flex gap-2">
                <button className="btn-secondary flex-1" onClick={next}>Scan next</button>
                <Link href={`/admin/attendees/${result.attendeeId}`} className="btn-ghost text-muted">Open</Link>
              </div>
            </div>
          )}
        </div>
    </div>
  );
}
