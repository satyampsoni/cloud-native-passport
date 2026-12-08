"use client";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { saveTemplateAction, uploadBackgroundAction } from "@/app/admin/actions";
import { usePrinter } from "@/components/print/printer-provider";
import { useToast } from "@/components/toast";
import { PrintModeToggle } from "@/components/print/use-print-mode";
import { PT_TO_MM } from "@/lib/sticker/measure";
import { renderStickerSvg, SAMPLE_STICKERS } from "@/lib/sticker/render";
import { normaliseTemplate } from "@/lib/sticker/validate";
import {
  TEXT_FIELD_KEYS,
  type PrintMode,
  type StickerTemplate,
  type StoredTemplate,
  type TextFieldConfig,
  type TextFieldKey,
} from "@/lib/sticker/types";

type Selection = TextFieldKey | "photo" | "codeMask" | "qr";
type Box = { x: number; y: number; w: number; h: number };

const round = (v: number) => Math.round(v * 100) / 100;

function fieldBox(f: TextFieldConfig): Box {
  const size = f.fontSizePt * PT_TO_MM;
  const w = f.maxWidth;
  const x = f.align === "start" ? f.x : f.align === "middle" ? f.x - w / 2 : f.x - w;
  return { x, y: f.y - size * 0.82, w, h: size * 1.05 };
}

export function TemplateEditor({ initial, defaults }: { initial: StoredTemplate; defaults: StickerTemplate }) {
  const router = useRouter();
  const printer = usePrinter();
  const toast = useToast();
  const [saved, setSaved] = useState<StoredTemplate>(initial);
  const [t, setT] = useState<StickerTemplate>(() => normaliseTemplate(initial));
  const [selected, setSelected] = useState<Selection>("surname");
  const [mode, setMode] = useState<PrintMode>("full");
  const [sample, setSample] = useState<keyof typeof SAMPLE_STICKERS>("standard");
  const [guides, setGuides] = useState(true);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const overlay = useRef<SVGSVGElement>(null);
  const drag = useRef<{ sel: Selection; startX: number; startY: number; orig: { x: number; y: number } } | null>(null);

  const dirty = useMemo(() => JSON.stringify(t) !== JSON.stringify(normaliseTemplate(saved)), [t, saved]);
  const W = t.widthMm;
  const H = t.heightMm;

  const svg = useMemo(
    () =>
      renderStickerSvg(t, SAMPLE_STICKERS[sample].data, {
        mode,
        photoHref: sample === "standard" ? "/sample-photo.svg" : null,
        idPrefix: "editor",
        width: "100%",
        height: "100%",
        paperBackground: true,
      }),
    [t, sample, mode],
  );

  const position = (sel: Selection) =>
    sel === "photo" ? { x: t.photo.x, y: t.photo.y } : sel === "qr" ? { x: t.qr.x, y: t.qr.y } : sel === "codeMask" ? { x: t.codeMask.x, y: t.codeMask.y } : { x: t.fields[sel].x, y: t.fields[sel].y };

  const move = useCallback((sel: Selection, x: number, y: number) => {
    setT((prev) => {
      const next = structuredClone(prev);
      if (sel === "photo") Object.assign(next.photo, { x: round(x), y: round(y) });
      else if (sel === "qr") Object.assign(next.qr, { x: round(x), y: round(y) });
      else if (sel === "codeMask") Object.assign(next.codeMask, { x: round(x), y: round(y) });
      else Object.assign(next.fields[sel], { x: round(x), y: round(y) });
      return next;
    });
  }, []);

  const updateField = (key: TextFieldKey, patch: Partial<TextFieldConfig>) =>
    setT((prev) => ({ ...prev, fields: { ...prev.fields, [key]: { ...prev.fields[key], ...patch } } }));

  const mmPerPx = () => {
    const r = overlay.current!.getBoundingClientRect();
    return W / r.width;
  };

  const onPointerDown = (sel: Selection) => (e: React.PointerEvent) => {
    e.preventDefault();
    setSelected(sel);
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { sel, startX: e.clientX, startY: e.clientY, orig: position(sel) };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const k = mmPerPx();
    move(d.sel, d.orig.x + (e.clientX - d.startX) * k, d.orig.y + (e.clientY - d.startY) * k);
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 1 : 0.1;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!delta) return;
    e.preventDefault();
    const p = position(selected);
    move(selected, p.x + delta[0], p.y + delta[1]);
  };

  const save = async () => {
    setSaving(true);
    setStatus(null);
    const res = await saveTemplateAction(t);
    setSaving(false);
    if (res.ok) {
      setSaved(res.template);
      setT(normaliseTemplate(res.template));
      setStatus({ kind: "ok", text: `Saved as version ${res.template.version}.` });
      toast(`Template saved (version ${res.template.version})`);
      router.refresh();
    } else setStatus({ kind: "error", text: res.error });
  };

  const upload = async (file: File) => {
    setUploading(true);
    setStatus(null);
    const fd = new FormData();
    fd.set("background", file);
    const res = await uploadBackgroundAction(fd, { widthMm: W, heightMm: H });
    setUploading(false);
    if (res.ok) {
      setT((prev) => ({ ...prev, background: { src: res.url, pixelWidth: res.pixelWidth, pixelHeight: res.pixelHeight } }));
      setStatus({ kind: "ok", text: "Background uploaded. Save to use it for printing." });
    } else setStatus({ kind: "error", text: res.error });
  };

  const boxes: { sel: Selection; label: string; box: Box; hidden: boolean }[] = [
    { sel: "photo", label: "Photo", box: { x: t.photo.x, y: t.photo.y, w: t.photo.width, h: t.photo.height }, hidden: !t.photo.visible },
    { sel: "qr", label: "QR code", box: { x: t.qr.x, y: t.qr.y, w: t.qr.size, h: t.qr.size }, hidden: !t.qr.visible || (mode === "variable" && !t.qr.variableMode) },
    ...(mode === "full" && t.codeMask.enabled
      ? [{ sel: "codeMask" as const, label: "Code mask", box: { x: t.codeMask.x, y: t.codeMask.y, w: t.codeMask.width, h: t.codeMask.height }, hidden: false }]
      : []),
    ...TEXT_FIELD_KEYS.map((k) => ({ sel: k as Selection, label: t.fields[k].label, box: fieldBox(t.fields[k]), hidden: !t.fields[k].visible || (mode === "variable" && !t.fields[k].variableMode) })),
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Sticker template</h1>
          <p className="mt-1 text-sm text-muted">
            {W} × {H} mm · {saved.version ? `version ${saved.version}` : "default configuration (not yet saved)"}
            {dirty && <span className="ml-2 text-amber-700">Unsaved changes</span>}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button className="btn-ghost btn-sm text-muted" onClick={() => setT(normaliseTemplate({ ...defaults, background: t.background, printOffset: t.printOffset }))}>
            Reset fields to default
          </button>
          <button className="btn-secondary btn-sm" disabled={!dirty} onClick={() => setT(normaliseTemplate(saved))}>Discard</button>
          <button className="btn-primary btn-sm" disabled={!dirty || saving} onClick={save}>{saving ? "Saving…" : "Save template"}</button>
        </div>
      </div>
      {status && <p className={`mt-3 text-sm ${status.kind === "ok" ? "text-emerald-700" : "text-accent"}`}>{status.text}</p>}

      <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <PrintModeToggle mode={mode} onChange={setMode} />
            <select className="input h-8 w-auto text-[13px]" value={sample} onChange={(e) => setSample(e.target.value as keyof typeof SAMPLE_STICKERS)} aria-label="Sample data">
              {Object.entries(SAMPLE_STICKERS).map(([k, s]) => <option key={k} value={k}>Sample: {s.label}</option>)}
            </select>
            <label className="flex items-center gap-2 text-[13px] text-muted">
              <input type="checkbox" className="size-4 accent-brand-600" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> Field guides
            </label>
            <span className="ml-auto text-xs text-muted">Drag fields · arrow keys nudge 0.1 mm (Shift: 1 mm)</span>
          </div>
          <div className="rounded-lg border border-line bg-paper p-5">
            <div className="relative mx-auto w-full max-w-[900px] bg-white shadow-[0_1px_3px_rgba(24,33,63,0.12)]" style={{ aspectRatio: `${W} / ${H}` }}>
              <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: svg }} />
              <svg
                ref={overlay}
                viewBox={`0 0 ${W} ${H}`}
                className="absolute inset-0 size-full touch-none outline-none"
                tabIndex={0}
                onKeyDown={onKeyDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                aria-label="Field positions"
              >
                {boxes.filter((b) => !b.hidden).map(({ sel, label, box }) => {
                  const active = sel === selected;
                  if (!guides && !active) return null;
                  return (
                    <g key={sel} onPointerDown={onPointerDown(sel)} className="cursor-move">
                      <rect
                        x={box.x}
                        y={box.y}
                        width={box.w}
                        height={box.h}
                        fill={active ? "rgba(0,134,255,0.10)" : "rgba(24,33,63,0.03)"}
                        stroke={active ? "#0072E5" : "rgba(24,33,63,0.35)"}
                        strokeWidth={active ? 0.18 : 0.1}
                        strokeDasharray={active ? undefined : "0.5 0.4"}
                      />
                      {active && (
                        <text x={box.x + box.w} y={box.y + box.h + 1.5} textAnchor="end" fontSize={1.3} fill="#0072E5" fontFamily="system-ui" paintOrder="stroke" stroke="#fff" strokeWidth={0.4}>
                          {label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <section className="mt-8 grid gap-8 md:grid-cols-2">
            <div>
              <h2 className="text-sm font-semibold">Printer calibration</h2>
              <p className="mt-1 text-sm text-muted">
                Shift everything printed on the label to correct printer misalignment. Positive X moves right, positive Y moves down.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Num label="Horizontal offset (mm)" value={t.printOffset.xMm} step={0.1} min={-10} max={10} onChange={(v) => setT({ ...t, printOffset: { ...t.printOffset, xMm: v } })} />
                <Num label="Vertical offset (mm)" value={t.printOffset.yMm} step={0.1} min={-10} max={10} onChange={(v) => setT({ ...t, printOffset: { ...t.printOffset, yMm: v } })} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn-secondary btn-sm" disabled={printer.busy} onClick={() => printer.printTest({ mode: "full", template: t })}>Test print · full</button>
                <button className="btn-secondary btn-sm" disabled={printer.busy} onClick={() => printer.printTest({ mode: "variable", template: t })}>Test print · variable</button>
              </div>
              <p className="mt-2 text-xs text-muted">Test prints use the unsaved settings above and include a 0.3 mm edge frame, centre cross and 5 mm ticks.</p>
            </div>
            <div>
              <h2 className="text-sm font-semibold">Background artwork</h2>
              <p className="mt-1 text-sm text-muted">
                PNG at {W}:{H} ratio, at least 886 × 531 px (300 DPI), up to 4 MB. The artwork is used as-is and never modified.
              </p>
              <p className="mt-3 truncate font-mono text-xs text-muted" title={t.background.src.startsWith("data:") ? "Inline image" : t.background.src}>
                {t.background.src.startsWith("data:") ? "Uploaded image (inline)" : t.background.src}
                {t.background.pixelWidth ? ` · ${t.background.pixelWidth}×${t.background.pixelHeight} px` : ""}
              </p>
              <label className="btn-secondary btn-sm mt-3 cursor-pointer">
                {uploading ? "Uploading…" : "Replace background"}
                <input
                  type="file"
                  accept="image/png"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void upload(f);
                  }}
                />
              </label>
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <div>
            <h2 className="mb-2 text-sm font-semibold">Fields</h2>
            <div className="flex flex-wrap gap-1.5">
              {(["photo", "qr", ...TEXT_FIELD_KEYS, "codeMask"] as Selection[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setSelected(s)}
                  className={`rounded-md border px-2 py-1 text-xs font-medium ${selected === s ? "border-brand-600 bg-brand-600 text-white" : "border-line text-muted hover:text-navy"}`}
                >
                  {s === "photo" ? "Photo" : s === "qr" ? "QR code" : s === "codeMask" ? "Code mask" : t.fields[s].label}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-line p-4">
            {selected === "photo" ? (
              <div className="grid grid-cols-2 gap-3">
                <Num label="X (mm)" value={t.photo.x} onChange={(v) => setT({ ...t, photo: { ...t.photo, x: v } })} />
                <Num label="Y (mm)" value={t.photo.y} onChange={(v) => setT({ ...t, photo: { ...t.photo, y: v } })} />
                <Num label="Width (mm)" value={t.photo.width} min={1} onChange={(v) => setT({ ...t, photo: { ...t.photo, width: v } })} />
                <Num label="Height (mm)" value={t.photo.height} min={1} onChange={(v) => setT({ ...t, photo: { ...t.photo, height: v } })} />
                <Check label="Visible" checked={t.photo.visible} onChange={(v) => setT({ ...t, photo: { ...t.photo, visible: v } })} />
                <Check label="Print in variable mode" checked={t.photo.variableMode} onChange={(v) => setT({ ...t, photo: { ...t.photo, variableMode: v } })} />
              </div>
            ) : selected === "qr" ? (
              <div className="grid grid-cols-2 gap-3">
                <p className="col-span-2 text-xs leading-relaxed text-muted">
                  Links to the organiser scan page. Keep it at least 12 mm wide so phones read it easily.
                </p>
                <Num label="X (mm)" value={t.qr.x} onChange={(v) => setT({ ...t, qr: { ...t.qr, x: v } })} />
                <Num label="Y (mm)" value={t.qr.y} onChange={(v) => setT({ ...t, qr: { ...t.qr, y: v } })} />
                <Num label="Size (mm)" value={t.qr.size} min={5} onChange={(v) => setT({ ...t, qr: { ...t.qr, size: v } })} />
                <div />
                <Check label="White background" checked={t.qr.background} onChange={(v) => setT({ ...t, qr: { ...t.qr, background: v } })} />
                <Check label="Visible" checked={t.qr.visible} onChange={(v) => setT({ ...t, qr: { ...t.qr, visible: v } })} />
                <Check label="Print in variable mode" checked={t.qr.variableMode} onChange={(v) => setT({ ...t, qr: { ...t.qr, variableMode: v } })} />
              </div>
            ) : selected === "codeMask" ? (
              <div className="grid grid-cols-2 gap-3">
                <p className="col-span-2 text-xs text-muted">
                  Covers the template&apos;s placeholder chevrons in full-sticker mode so the generated code is legible. Not used in variable-data mode.
                </p>
                <Num label="X (mm)" value={t.codeMask.x} onChange={(v) => setT({ ...t, codeMask: { ...t.codeMask, x: v } })} />
                <Num label="Y (mm)" value={t.codeMask.y} onChange={(v) => setT({ ...t, codeMask: { ...t.codeMask, y: v } })} />
                <Num label="Width (mm)" value={t.codeMask.width} min={0} onChange={(v) => setT({ ...t, codeMask: { ...t.codeMask, width: v } })} />
                <Num label="Height (mm)" value={t.codeMask.height} min={0} onChange={(v) => setT({ ...t, codeMask: { ...t.codeMask, height: v } })} />
                <Color label="Colour" value={t.codeMask.color} onChange={(v) => setT({ ...t, codeMask: { ...t.codeMask, color: v } })} />
                <Check label="Enabled" checked={t.codeMask.enabled} onChange={(v) => setT({ ...t, codeMask: { ...t.codeMask, enabled: v } })} />
              </div>
            ) : (
              <FieldEditor field={t.fields[selected]} onChange={(p) => updateField(selected, p)} />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function FieldEditor({ field: f, onChange }: { field: TextFieldConfig; onChange: (p: Partial<TextFieldConfig>) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Num label="X (mm)" value={f.x} onChange={(x) => onChange({ x })} />
      <Num label="Baseline Y (mm)" value={f.y} onChange={(y) => onChange({ y })} />
      <Num label="Font size (pt)" value={f.fontSizePt} step={0.1} min={2} max={40} onChange={(fontSizePt) => onChange({ fontSizePt, minFontSizePt: Math.min(f.minFontSizePt, fontSizePt) })} />
      <Num label="Min size (pt)" value={f.minFontSizePt} step={0.1} min={2} max={f.fontSizePt} onChange={(minFontSizePt) => onChange({ minFontSizePt })} />
      <Num label="Max width (mm)" value={f.maxWidth} min={1} onChange={(maxWidth) => onChange({ maxWidth })} />
      <label>
        <span className="label">Weight</span>
        <select className="input" value={f.fontWeight} onChange={(e) => onChange({ fontWeight: Number(e.target.value) as TextFieldConfig["fontWeight"] })}>
          {f.fontFamily === "mono" ? <option value={500}>Medium</option> : (
            <>
              <option value={400}>Regular</option>
              <option value={500}>Medium</option>
              <option value={600}>Semibold</option>
              <option value={700}>Bold</option>
            </>
          )}
        </select>
      </label>
      <label>
        <span className="label">Alignment</span>
        <select className="input" value={f.align} onChange={(e) => onChange({ align: e.target.value as TextFieldConfig["align"] })}>
          <option value="start">Left</option>
          <option value="middle">Centre</option>
          <option value="end">Right</option>
        </select>
      </label>
      <Color label="Text colour" value={f.color} onChange={(color) => onChange({ color })} />
      <label>
        <span className="label">Case</span>
        <select className="input" value={f.transform} onChange={(e) => onChange({ transform: e.target.value as TextFieldConfig["transform"] })}>
          <option value="none">As entered</option>
          <option value="uppercase">Uppercase</option>
        </select>
      </label>
      <label>
        <span className="label">Long text</span>
        <select className="input" value={f.fit} onChange={(e) => onChange({ fit: e.target.value as TextFieldConfig["fit"] })}>
          <option value="shrink">Shrink to fit</option>
          <option value="stretch">Stretch to width</option>
        </select>
      </label>
      <Check label="Visible" checked={f.visible} onChange={(visible) => onChange({ visible })} />
      <Check label="Print in variable mode" checked={f.variableMode} onChange={(variableMode) => onChange({ variableMode })} />
    </div>
  );
}

/**
 * Free-typing number field. The text is kept as typed ("", "5.", "-") while editing; valid
 * in-range values apply live, and the value is clamped to [min, max] when the field loses focus
 * or Enter is pressed. Arrow keys / the spinner step by `step`.
 */
function Num({ label, value, onChange, step = 0.05, min = -100, max = 300 }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const round = (v: number) => Math.round(v * 1000) / 1000;
  const commit = () => {
    if (draft === null) return;
    const v = Number(draft.replace(",", "."));
    if (draft.trim() !== "" && Number.isFinite(v)) onChange(round(Math.min(max, Math.max(min, v))));
    setDraft(null);
  };
  return (
    <label>
      <span className="label">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        className="input tabular-nums"
        value={draft ?? String(value)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const text = e.target.value;
          if (!/^-?\d*[.,]?\d*$/.test(text)) return;
          setDraft(text);
          const v = Number(text.replace(",", "."));
          if (text.trim() !== "" && Number.isFinite(v) && v >= min && v <= max) onChange(round(v));
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const base = draft !== null && Number.isFinite(Number(draft)) && draft !== "" ? Number(draft) : value;
            const mult = e.shiftKey ? 10 : 1;
            const next = round(Math.min(max, Math.max(min, base + (e.key === "ArrowUp" ? step : -step) * mult)));
            setDraft(null);
            onChange(next);
          } else if (e.key === "Escape") setDraft(null);
        }}
      />
    </label>
  );
}

function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label>
      <span className="label">{label}</span>
      <span className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-9 w-10 cursor-pointer rounded border border-line bg-white p-0.5" />
        <span className="font-mono text-xs text-muted">{value}</span>
      </span>
    </label>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="col-span-2 flex items-center gap-2 text-sm">
      <input type="checkbox" className="size-4 accent-brand-600" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}
