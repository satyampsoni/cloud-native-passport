"use client";
import { useEffect, useRef, useState } from "react";

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/**
 * Live camera QR scanner. Uses the browser's BarcodeDetector where available (Chrome, Android)
 * and falls back to jsQR (Safari, Firefox). Calls onScan once per new code while active.
 */
export function QrScanner({ active, onScan }: { active: boolean; onScan: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const onScanRef = useRef(onScan);
  const activeRef = useRef(active);
  useEffect(() => {
    onScanRef.current = onScan;
    activeRef.current = active;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = { text: "", at: 0 };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(window.isSecureContext ? "This browser can't use the camera." : "The camera needs HTTPS. Open the desk on its https:// address.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
      } catch (e) {
        const name = (e as DOMException).name;
        setError(name === "NotAllowedError" ? "Camera access was blocked. Allow it in the browser's site settings, or type the passport number below." : "No camera found. Type the passport number below.");
        return;
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      setReady(true);

      const BD = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
      let detector: Detector | null = null;
      try {
        detector = BD ? new BD({ formats: ["qr_code"] }) : null;
      } catch {
        detector = null;
      }
      const jsQR = detector ? null : (await import("jsqr")).default;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

      const tick = async () => {
        if (stopped) return;
        if (activeRef.current && v.readyState >= 2 && v.videoWidth) {
          let text: string | null = null;
          try {
            if (detector) {
              text = (await detector.detect(v))[0]?.rawValue ?? null;
            } else if (jsQR) {
              const scale = Math.min(1, 720 / v.videoWidth);
              canvas.width = Math.round(v.videoWidth * scale);
              canvas.height = Math.round(v.videoHeight * scale);
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
              const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
              text = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null;
            }
          } catch {
            text = null;
          }
          const now = Date.now();
          // The same code held in view is reported once every 3 s at most.
          if (text && (text !== last.text || now - last.at > 3000)) {
            last = { text, at: now };
            navigator.vibrate?.(40);
            onScanRef.current(text);
          }
        }
        timer = setTimeout(tick, 120);
      };
      tick();
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-navy">
      <video ref={video} className="size-full object-cover" playsInline muted />
      {ready && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className={`size-[58%] rounded-2xl border-[3px] transition-colors duration-200 ${active ? "border-white/90" : "border-white/30"}`} />
        </div>
      )}
      {!ready && !error && <p className="absolute inset-0 flex items-center justify-center text-sm text-white/70">Starting camera…</p>}
      {error && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/85">{error}</p>}
      {ready && !active && <div className="absolute inset-0 bg-navy/45" aria-hidden />}
    </div>
  );
}
