"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/** "browser" = the browser's print dialog; anything else is a printer name for direct printing. */
export type PrintTarget = "browser" | { printer: string };

const KEY = "passport.printTarget";
const listeners = new Set<() => void>();

function readRaw(): string {
  try {
    return localStorage.getItem(KEY) ?? "browser";
  } catch {
    return "browser";
  }
}

/** Current target, read outside React (used when a print starts). */
export function readPrintTarget(): PrintTarget {
  const v = readRaw();
  return v === "browser" ? "browser" : { printer: v };
}

export function usePrintTarget(): [string, (v: string) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    readRaw,
    () => "browser",
  );
  const set = useCallback((v: string) => {
    try {
      localStorage.setItem(KEY, v);
    } catch {}
    listeners.forEach((l) => l());
  }, []);
  return [value, set];
}

export interface PrinterList {
  available: boolean;
  reason?: string;
  printers: { name: string; state: string }[];
  defaultPrinter: string | null;
}

let cache: Promise<PrinterList> | null = null;
export function fetchPrinters(refresh = false): Promise<PrinterList> {
  if (!cache || refresh)
    cache = fetch("/api/admin/print", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { available: false, reason: "Not signed in", printers: [], defaultPrinter: null }))
      .catch(() => ({ available: false, reason: "Could not reach the server", printers: [], defaultPrinter: null }));
  return cache;
}

const pretty = (n: string) => n.replace(/_/g, " ");

/** Picks where stickers go: the browser print dialog, or straight to a printer on this computer. */
export function PrinterSelect() {
  const [value, setValue] = usePrintTarget();
  const [list, setList] = useState<PrinterList | null>(null);

  useEffect(() => {
    let live = true;
    fetchPrinters().then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, []);

  // A saved printer that has disappeared falls back to the dialog.
  const known = value === "browser" || list?.printers.some((p) => p.name === value);
  const current = list && !known ? "browser" : value;

  return (
    <label className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white pr-1 pl-2.5 text-[13px] focus-within:border-brand-500">
      <span className="text-muted">Send to</span>
      <select
        aria-label="Printer"
        value={current}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => fetchPrinters(true).then(setList)}
        className="h-7 max-w-48 truncate bg-transparent font-medium text-navy outline-none"
        title={list && !list.available ? list.reason : undefined}
      >
        <option value="browser">Print dialog</option>
        {list?.available &&
          list.printers.map((p) => (
            <option key={p.name} value={p.name} disabled={p.state === "disabled"}>
              {pretty(p.name)}
              {p.name === list.defaultPrinter ? " (default)" : ""}
              {p.state === "disabled" ? " (offline)" : ""}
            </option>
          ))}
      </select>
    </label>
  );
}

export function prettyPrinter(n: string) {
  return pretty(n);
}
