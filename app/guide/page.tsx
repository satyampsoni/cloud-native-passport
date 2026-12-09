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
  { name: "Sandbox", line: "Your first stamp. Welcome in." },
  { name: "Incubating", line: "You keep coming back and sharing." },
  { name: "Graduated", line: "A familiar face and a voice of the community." },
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

        <section className="enter enter-2 mt-12" aria-labelledby="levels">
          <h2 id="levels" className="text-center text-lg font-semibold">Grow through the levels</h2>
          <p className="mx-auto mt-1 max-w-md text-center text-sm leading-relaxed text-muted">
            Stamps and stories add up. Each level comes with a little thank-you from the community, revealed when you get there.
          </p>
          <ol className="relative mt-8 grid gap-6 sm:grid-cols-3 sm:gap-4">
            <span className="absolute top-6 right-[16%] left-[16%] hidden h-0.5 bg-gradient-to-r from-brand-200 via-brand-500 to-navy sm:block" aria-hidden />
            {LEVELS.map((l, i) => (
              <li key={l.name} className="relative flex items-center gap-4 sm:flex-col sm:text-center">
                <span
                  className="relative flex size-12 shrink-0 items-center justify-center rounded-full text-base font-bold text-white ring-4 ring-white"
                  style={{ background: ["#7FA8F5", "#0072E5", "#0B1F3A"][i] }}
                >
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold">{l.name}</p>
                  <p className="mt-0.5 text-sm text-muted">{l.line}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-center text-sm text-muted">…and more to come as the community grows.</p>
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
