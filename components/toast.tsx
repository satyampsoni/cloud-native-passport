"use client";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type Tone = "success" | "error" | "info";
interface Toast {
  id: number;
  message: string;
  tone: Tone;
}

const Ctx = createContext<(message: string, tone?: Tone) => void>(() => {});

/** Short confirmation after an action ("Issued 3 passports"). */
export const useToast = () => useContext(Ctx);

const DOT: Record<Tone, string> = { success: "bg-emerald-500", error: "bg-accent", info: "bg-brand-500" };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const toast = useCallback((message: string, tone: Tone = "success") => {
    const id = ++next.current;
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 6000 : 3200);
  }, []);
  const value = useMemo(() => toast, [toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite" role="status">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="toast pointer-events-auto flex items-center gap-2.5 rounded-full bg-navy py-2.5 pr-5 pl-4 text-sm font-medium text-white shadow-[0_12px_32px_-12px_rgba(11,31,58,0.6)]"
          >
            <span className={`size-2 rounded-full ${DOT[t.tone]}`} aria-hidden />
            {t.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
