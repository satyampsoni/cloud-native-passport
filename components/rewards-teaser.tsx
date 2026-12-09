import Link from "next/link";
import { LEVELS, LevelStamp } from "@/components/levels";

/** A short, exciting summary of what the passport unlocks, linking to the full guide. */
export function RewardsTeaser() {
  return (
    <section className="overflow-hidden rounded-2xl bg-navy text-white shadow-[0_16px_40px_-20px_rgba(11,31,58,0.6)]" aria-labelledby="rewards-teaser">
      <div className="px-5 pt-5">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-brand-200 uppercase">More than a sticker</p>
        <h2 id="rewards-teaser" className="mt-1 text-lg leading-snug font-semibold">Collect stamps at meetups. Unlock rewards.</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-white/75">
          Every meetup you attend and every story you share moves your passport up a level.
        </p>
      </div>
      <ol className="mt-4 grid grid-cols-3 gap-2 px-3">
        {LEVELS.map((l, i) => (
          <li key={l.name} className="flex flex-col items-center rounded-xl bg-white px-1.5 pt-3 pb-2.5 text-center text-navy">
            <LevelStamp name={l.name} color={l.color} tilt={[-8, 6, -4][i]} size={64} />
            <p className="mt-2 text-[11px] leading-snug text-muted">{l.perks[i === 0 ? 1 : 0]}</p>
          </li>
        ))}
      </ol>
      <Link
        href="/guide"
        className="mt-3 flex items-center justify-between border-t border-white/10 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/5"
      >
        See all rewards and how it works
        <span aria-hidden>→</span>
      </Link>
    </section>
  );
}
