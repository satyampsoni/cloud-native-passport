"use client";

export function QrActions({ svg }: { svg: string }) {
  const href = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return (
    <div className="mt-6 flex gap-2">
      <button className="btn-primary" onClick={() => window.print()}>Print poster</button>
      <a className="btn-secondary" href={href} download="passport-registration-qr.svg">Download SVG</a>
    </div>
  );
}
