"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/**
 * Keeps the desk current. With Supabase it subscribes to Realtime changes on attendees,
 * passports and print jobs (RLS-filtered) and refreshes server components. In demo mode
 * it polls instead.
 */
export function LiveUpdates({ demo, url, anonKey }: { demo: boolean; url: string; anonKey: string }) {
  const router = useRouter();
  const [toast, setToast] = useState<string | null>(null);
  const [status, setStatus] = useState<"live" | "connecting" | "offline">(demo ? "live" : "connecting");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 400);
    };
    if (demo) {
      const id = setInterval(() => {
        if (document.visibilityState === "visible") router.refresh();
      }, 5000);
      return () => clearInterval(id);
    }
    const supabase = createBrowserSupabase(url, anonKey);
    const channel = supabase
      .channel("desk")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "attendees" }, (payload) => {
        const r = payload.new as { given_name?: string; surname?: string };
        setToast(`New registration: ${[r.given_name, r.surname].filter(Boolean).join(" ")}`);
        refresh();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "passports" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "print_jobs" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "attendees" }, refresh)
      .subscribe((s) => setStatus(s === "SUBSCRIBED" ? "live" : s === "CLOSED" || s === "CHANNEL_ERROR" || s === "TIMED_OUT" ? "offline" : "connecting"));
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [demo, url, anonKey, router]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      <span className="flex items-center gap-1.5 text-xs text-muted" title={demo ? "Demo mode refreshes every 5 seconds" : "Realtime connection"}>
        <span className={`size-1.5 rounded-full ${status === "live" ? "bg-emerald-500" : status === "connecting" ? "bg-amber-400" : "bg-accent"}`} />
        {status === "live" ? "Live" : status === "connecting" ? "Connecting" : "Offline"}
      </span>
      {toast && (
        <div role="status" className="toast no-print fixed right-4 bottom-14 z-50 flex items-center gap-2.5 rounded-xl border border-brand-200 bg-white px-4 py-3 text-sm shadow-[0_12px_32px_-12px_rgba(0,114,229,0.35)]">
          <span className="size-2 rounded-full bg-brand-500" aria-hidden />
          {toast}
        </div>
      )}
    </>
  );
}
