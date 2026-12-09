import type { Metadata } from "next";
import Link from "next/link";
import { BrandLockup } from "@/components/brand";
import { FEEDBACK_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "How the passport works",
  description: "Collect stamps at Cloud Native New Delhi meetups, share your experience and grow with the community.",
};

const CODE_OF_CONDUCT = "https://github.com/cncf/foundation/blob/main/code-of-conduct.md";

const STORIES = [
  { label: "Blog post", d: "M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 17h5" },
  { label: "Video", d: "M4 6h12v12H4zM16 10l4-2v8l-4-2" },
  { label: "LinkedIn post", d: "M5 9v10M5 5v.01M10 19v-6a3 3 0 0 1 6 0v6M10 10v9" },
  { label: "X / Twitter post", d: "M5 5l14 14M19 5L5 19" },
];

const LEVELS = [
  {
    name: "Sandbox",
    color: "#4F86E8",
    how: "Your first meetup stamp",
    perks: ["Your Community Passport sticker", "First to hear about upcoming meetups"],
  },
  {
    name: "Incubating",
    color: "#0072E5",
    how: "Regular stamps and your first stories",
    perks: ["Community swag pack", "A shout-out on our socials", "An invite to volunteer at meetups"],
  },
  {
    name: "Graduated",
    color: "#0B1F3A",
    how: "Consistent stamps and a body of stories",
    perks: ["Exclusive Graduated merch", "A featured member spotlight", "A chance to give a lightning talk or co-host a meetup"],
  },
];

const SHARE = [
  "Write about a meetup you attended: a talk you liked, what you learned, who you met.",
  "Post it as a blog, a video, or on LinkedIn or X.",
  "Tag Cloud Native New Delhi so we can cheer you on.",
  "Add the links to your passport with your passport number.",
];

const GOOD_TO_KNOW: React.ReactNode[] = [
  "The passport is a community initiative, run by volunteers of Cloud Native New Delhi to celebrate the people who keep showing up.",
  "It doesn't reserve a seat. Each event has its own registration.",
  "Stamps are for meetups you attend in person.",
  "Levels and perks are a thank-you from the community. They depend on what the organisers can offer and may change as we grow.",
  "Share your own experience, in your own words. One post counts once.",
  <>
    Be kind and follow the{" "}
    <a href={CODE_OF_CONDUCT} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 underline underline-offset-2">
      CNCF Code of Conduct
    </a>
    , at events and online.
  </>,
  "Your details are only seen by the organising team. Ask at the desk any time to have them removed.",
];

/** A rubber-stamp style badge for a level. */
function LevelStamp({ name, color, tilt }: { name: string; color: string; tilt: number }) {
  return (
    <div className="mx-auto flex size-[104px] items-center justify-center rounded-full border-[3px] p-1.5" style={{ borderColor: color, color, transform: `rotate(${tilt}deg)` }}>
      <div className="flex size-full flex-col items-center justify-center rounded-full border border-dashed text-center" style={{ borderColor: color }}>
        <span className="text-[8px] font-semibold tracking-[0.2em]">CNCG DELHI</span>
        <span className="my-0.5 text-[13px] leading-none font-extrabold tracking-wider uppercase">{name}</span>
        <span className="text-[10px] leading-none">★ ★ ★</span>
      </div>
    </div>
  );
}

function Stamp({ filled, i }: { filled: boolean; i: number }) {
  return filled ? (
    <span
      className="flex aspect-square items-center justify-center rounded-full border-2 border-dashed border-brand-600/70 bg-brand-50 text-[9px] font-bold tracking-wider text-brand-700"
      style={{ transform: `rotate(${[-12, 8, -4][i % 3]}deg)` }}
    >
      MEETUP
    </span>
  ) : (
    <span className="aspect-square rounded-full border-2 border-dashed border-line" />
  );
}

export default function GuidePage() {
  return (
    <div className="app-shell flex flex-1 flex-col bg-gradient-to-b from-brand-50 via-white to-white">
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+4rem)] sm:pt-12">
        <header className="enter text-center">
          <Link href="/" aria-label="Home">
            <BrandLockup width={120} className="mx-auto h-auto" />
          </Link>
          <p className="mt-6 text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">A community initiative</p>
          <h1 className="mt-2 text-[30px] font-semibold tracking-tight sm:text-[36px]">Show up. Share. Grow together.</h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
            Your Community Passport keeps track of the meetups you come to and the stories you share about them. The more
            you take part, the more the community has to give back.
          </p>
        </header>

        {/* The passport, as an open booklet: stamps on the left, stories on the right. */}
        <section className="enter enter-1 mt-10" aria-label="How it works">
          <div className="grid overflow-hidden rounded-3xl border border-navy/10 bg-white shadow-[0_20px_50px_-24px_rgba(11,31,58,0.35)] sm:grid-cols-2">
            <div className="p-6 sm:border-r sm:border-dashed sm:border-line">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">Page 1 · Stamps</p>
              <h2 className="mt-1 text-lg font-semibold">Come to meetups</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">The desk scans your passport and adds a stamp for every meetup you attend.</p>
              <div className="mt-5 grid grid-cols-3 gap-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <Stamp key={i} filled={i < 3} i={i} />
                ))}
              </div>
            </div>
            <div className="border-t border-dashed border-line bg-paper/50 p-6 sm:border-t-0">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">Page 2 · Stories</p>
              <h2 className="mt-1 text-lg font-semibold">Share the experience</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">Tell others what it was like, and add the links to your passport.</p>
              <ul className="mt-5 grid grid-cols-2 gap-2">
                {STORIES.map((s) => (
                  <li key={s.label} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-medium ring-1 ring-line">
                    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-brand-600" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d={s.d} />
                    </svg>
                    {s.label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="enter enter-2 mt-14" aria-labelledby="levels">
          <p className="text-center text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">Rewards</p>
          <h2 id="levels" className="mt-1 text-center text-2xl font-semibold tracking-tight">Collect stamps. Unlock rewards.</h2>
          <p className="mx-auto mt-2 max-w-md text-center text-sm leading-relaxed text-muted">
            Every meetup and every story moves you closer to the next level, and each level comes with something new.
          </p>
          <ol className="relative mt-8 grid gap-5 sm:grid-cols-3 sm:gap-4">
            <span className="absolute top-[52px] right-[16%] left-[16%] hidden border-t-2 border-dashed border-brand-200 sm:block" aria-hidden />
            {LEVELS.map((l, i) => (
              <li key={l.name} className="relative flex flex-col rounded-2xl border border-line bg-white p-5 shadow-[0_10px_30px_-20px_rgba(11,31,58,0.4)]">
                <LevelStamp name={l.name} color={l.color} tilt={[-8, 6, -4][i]} />
                <p className="mt-4 text-center text-xs font-medium text-muted">{l.how}</p>
                <p className="mt-4 text-[11px] font-semibold tracking-[0.14em] text-navy uppercase">Unlocks</p>
                <ul className="mt-2 space-y-2">
                  {l.perks.map((p) => (
                    <li key={p} className="flex gap-2 text-sm leading-snug">
                      <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0" style={{ color: l.color }} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1.5-3-5-3.5-5-1s3 1 5 1c2 0 5 1.5 5-1s-3.5-2-5 1" />
                      </svg>
                      {p}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex items-center gap-4 rounded-2xl border border-dashed border-brand-500/40 bg-brand-50/60 p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-brand-500/60 text-xl text-brand-600" aria-hidden>
              ★
            </span>
            <p className="text-sm leading-relaxed">
              <span className="font-semibold text-navy">And beyond.</span>{" "}
              <span className="text-muted">Bigger surprises for the members who keep showing up and sharing. New levels are added as the community grows.</span>
            </p>
          </div>
          <p className="mt-4 text-center text-xs text-muted">Rewards are a thank-you from volunteers and partners, so they can vary from event to event.</p>
        </section>

        <section className="enter enter-3 mt-12 rounded-3xl bg-navy p-6 text-white sm:p-8" aria-labelledby="share">
          <h2 id="share" className="text-lg font-semibold">Share your story</h2>
          <ul className="mt-4 space-y-2.5">
            {SHARE.map((s) => (
              <li key={s} className="flex gap-3 text-sm leading-relaxed text-white/85">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-200" aria-hidden />
                {s}
              </li>
            ))}
          </ul>
          <Link href="/contribute" className="mt-6 inline-flex h-11 items-center rounded-lg bg-white px-5 text-sm font-semibold text-navy hover:bg-brand-50">
            Add your links
          </Link>
        </section>

        <section className="mt-12" aria-labelledby="know">
          <h2 id="know" className="text-lg font-semibold">Good to know</h2>
          <ul className="mt-4 space-y-3">
            {GOOD_TO_KNOW.map((t, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed text-muted">
                <svg viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0 text-brand-600" fill="currentColor" aria-hidden>
                  <path fillRule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z" clipRule="evenodd" />
                </svg>
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted">
            This is an open, evolving initiative. Ideas to make it better?{" "}
            <a href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 underline underline-offset-2">
              Open an issue on GitHub
            </a>
            .
          </p>
        </section>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/register" className="btn-primary h-11 px-6">Get your passport</Link>
          <Link href="/contribute" className="btn-secondary h-11 px-6">Add your links</Link>
        </div>
      </main>
    </div>
  );
}
