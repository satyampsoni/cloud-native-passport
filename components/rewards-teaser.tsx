import Link from "next/link";
import { LEVELS, LevelStamp } from "@/components/levels";

/** A short summary of what the passport unlocks, linking to the full guide. */
export function RewardsTeaser() {
  return (
    <section className="rounded-2xl border border-line bg-white" aria-labelledby="rewards-teaser">
      <div className="px-5 pt-5 text-center">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-brand-700 uppercase">More than a sticker</p>
        <h2 id="rewards-teaser" className="mt-1 text-lg leading-snug font-semibold">Collect stamps at meetups. Unlock rewards.</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">Every meetup you attend and every story you share moves your passport up a level.</p>
      </div>
      <ol className="mt-5 grid grid-cols-3 gap-2 px-4">
        {LEVELS.map((l, i) => (
          <li key={l.name} className="flex flex-col items-center text-center">
            <LevelStamp name={l.name} color={l.color} tilt={[-8, 6, -4][i]} size={72} />
            <p className="mt-2 text-xs leading-snug text-muted">{l.perks[i === 0 ? 1 : 0]}</p>
          </li>
        ))}
      </ol>
      <Link
        href="/guide"
        className="mt-5 flex items-center justify-between border-t border-line px-5 py-3.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50"
      >
        See all rewards and how it works
        <span aria-hidden>→</span>
      </Link>
    </section>
  );
}
