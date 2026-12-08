"use client";
import { useCallback, useSyncExternalStore } from "react";
import type { PrintMode } from "@/lib/sticker/types";
import { PrinterSelect } from "./use-print-target";

const KEY = "passport.printMode";
const listeners = new Set<() => void>();

function read(): PrintMode {
  try {
    return localStorage.getItem(KEY) === "variable" ? "variable" : "full";
  } catch {
    return "full";
  }
}

/** The desk's print mode (full sticker vs variable data), remembered per browser. */
export function usePrintMode(): [PrintMode, (m: PrintMode) => void] {
  const mode = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => "full" as PrintMode,
  );
  const set = useCallback((m: PrintMode) => {
    try {
      localStorage.setItem(KEY, m);
    } catch {}
    listeners.forEach((l) => l());
  }, []);
  return [mode, set];
}

export function PrintModeToggle({ mode, onChange }: { mode: PrintMode; onChange: (m: PrintMode) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PrinterSelect />
      <ModeRadios mode={mode} onChange={onChange} />
    </div>
  );
}

function ModeRadios({ mode, onChange }: { mode: PrintMode; onChange: (m: PrintMode) => void }) {
  return (
    <div role="radiogroup" aria-label="Print mode" className="inline-flex rounded-lg border border-line bg-paper p-0.5 text-[13px]">
      {(
        [
          ["full", "Full sticker"],
          ["variable", "Variable data"],
        ] as const
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          onClick={() => onChange(value)}
          className={`h-7 rounded px-2.5 font-medium transition-colors ${mode === value ? "bg-white text-navy shadow-sm ring-1 ring-line" : "text-muted hover:text-navy"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
