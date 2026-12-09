import type { Metadata } from "next";
import Link from "next/link";
import { BrandLockup } from "@/components/brand";

export const metadata: Metadata = {
  title: "How the passport works",
  description: "Collect stamps, share your meetup stories and unlock levels with the Cloud Native New Delhi Community Passport.",
};

const UPDATED = "9 December 2026";

const STEPS = [
  {
    title: "Show up",
    body: "Bring your passport to Cloud Native New Delhi meetups. The desk scans it and adds a stamp for every event you attend in person.",
  },
  {
    title: "Share the story",
    body: "Write a LinkedIn post, record a short video or publish a blog post about the meetup: a talk that stayed with you, something you learned, the people you met and how it felt to be in the room.",
  },
  {
    title: "Grow with the community",
    body: "Stamps and stories add up. As they do, your passport moves to a new level, and each level opens up more of what the community has to offer.",
  },
];

const LEVELS = [
  {
    name: "Sandbox",
    tag: "Where every journey starts",
    body: "Your passport is issued and your first stamp is in. Welcome to the community.",
  },
  {
    name: "Incubating",
    tag: "A regular face",
    body: "You keep coming back, and you have started sharing your meetup experiences publicly. Reached through a set number of stamps together with published contributions.",
  },
  {
    name: "Graduated",
    tag: "A voice of the community",
    body: "Consistent attendance and a body of shared work across formats: posts, videos and writing that bring new people to the community.",
  },
];

const CONTENT_RULES = [
  "It is about a Cloud Native New Delhi meetup you attended and were stamped at.",
  "It is your own work, in your own words, and reflects your genuine experience.",
  "It is public: a LinkedIn post or video, a YouTube video, or a blog post on a public platform (your own site, Medium, Dev.to, Hashnode and similar).",
  "It tags the Cloud Native New Delhi community and uses the event hashtag shared at the meetup.",
  "It respects others: ask before featuring someone by name or face, and leave out anything shared in confidence.",
  "Each piece counts once, for one event. Reposts, edits of the same piece and cross-posts of the same text count as one.",
];

const TERMS: { title: string; body: string[] }[] = [
  {
    title: "About the programme",
    body: [
      "The Community Passport (the \"Passport\") is a free, voluntary recognition programme run by the volunteer organising team of Cloud Native New Delhi (the \"Organisers\"), a Cloud Native Community Group. By registering for or using a Passport you agree to these terms.",
    ],
  },
  {
    title: "No entitlement to attend events",
    body: [
      "Holding a Passport, at any level, does not reserve a place at, guarantee acceptance to, or give priority for any future event. Every event has its own registration, capacity and selection, decided by the Organisers.",
    ],
  },
  {
    title: "Eligibility and issue",
    body: [
      "One Passport is issued per person, using accurate details. A Passport is personal and may not be shared, transferred or used by anyone else, including its QR code.",
      "The Organisers may decline to issue, or may withdraw, a Passport at their discretion.",
    ],
  },
  {
    title: "Stamps",
    body: [
      "A stamp is recorded only for verified, in-person attendance, scanned by the Organisers at the event. Stamps are not added retrospectively except at the Organisers' discretion, and the Organisers' attendance record is final.",
    ],
  },
  {
    title: "Contributions",
    body: [
      "Posts, videos and blog posts count towards a level only if they meet the content guidelines on this page. The Organisers decide whether a contribution qualifies and may ask you to show that it is yours.",
      "You keep ownership of everything you create. By submitting a link, you allow the community to share, link to or quote it, with credit to you, on its own channels.",
    ],
  },
  {
    title: "Levels and benefits",
    body: [
      "The criteria for each level, and the benefits attached to it, are set by the Organisers. They may be shared only with members who reach that level, and they may change over time.",
      "Benefits are offered subject to availability, may be limited in number or time, have no cash value, and cannot be transferred, exchanged or sold. Benefits provided by partners or sponsors are also subject to their own terms.",
    ],
  },
  {
    title: "Conduct and fair play",
    body: [
      "Participation is subject to the CNCF Code of Conduct at every event and in every contribution.",
      "Misleading or copied content, purchased or artificial engagement, sharing a Passport, or any attempt to game the programme may lead to removal of stamps, levels and benefits, or of the Passport itself.",
    ],
  },
  {
    title: "Your information",
    body: [
      "Your registration details, photo, project, attendance and submitted links are used only to run the Passport programme and are visible only to the Organisers. You can ask at the passport desk for your Passport and its data to be deleted.",
    ],
  },
  {
    title: "Changes and decisions",
    body: [
      "The Organisers may change, pause or end the programme, its levels or its benefits at any time. Updated terms are published on this page, and continuing to use your Passport means you accept them.",
      "The Passport creates no contract of employment, sponsorship or endorsement. To the extent permitted by law, the Organisers are not liable for any loss arising from the programme. All decisions of the Organisers about the programme are final.",
    ],
  },
];

export default function GuidePage() {
  return (
    <div className="flex flex-1 flex-col bg-gradient-to-b from-brand-50 via-white to-white">
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+4rem)] sm:pt-12">
        <header className="enter text-center">
          <Link href="/" aria-label="Home">
            <BrandLockup width={120} className="mx-auto h-auto" />
          </Link>
          <p className="mt-6 text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">Community Passport</p>
          <h1 className="mt-2 text-[28px] font-semibold tracking-tight sm:text-[32px]">Every meetup leaves a mark</h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
            Your passport is a record of the time you spend with Cloud Native New Delhi. Each meetup adds a stamp, each
            story you share adds to your journey, and the further you go, the more the community opens up to you.
          </p>
        </header>

        <section className="enter enter-1 mt-10" aria-labelledby="how">
          <h2 id="how" className="text-lg font-semibold">How it works</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card p-4">
                <span className="flex size-7 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">{i + 1}</span>
                <h3 className="mt-3 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="enter enter-2 mt-10" aria-labelledby="levels">
          <h2 id="levels" className="text-lg font-semibold">Levels</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Named after the stages a CNCF project grows through. Each level brings recognition and benefits that grow with
            it; what they are is shared with members as they reach each one.
          </p>
          <ol className="mt-4 space-y-3">
            {LEVELS.map((l, i) => (
              <li key={l.name} className="card flex gap-4 p-4">
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                  style={{ background: ["#5B8DEF", "#0072E5", "#0B1F3A"][i] }}
                  aria-hidden
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-semibold">
                    {l.name} <span className="font-normal text-muted">· {l.tag}</span>
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{l.body}</p>
                </div>
              </li>
            ))}
            <li className="rounded-xl border border-dashed border-line p-4 text-sm leading-relaxed text-muted">
              <span className="font-semibold text-navy">And beyond.</span> More levels and benefits are added as the
              community grows, for members who keep showing up and sharing.
            </li>
          </ol>
        </section>

        <section className="enter enter-3 mt-10" aria-labelledby="share">
          <h2 id="share" className="text-lg font-semibold">Sharing that counts</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            The community grows when people hear about it from someone who was there. A post, video or blog post counts
            towards your level when:
          </p>
          <ul className="mt-4 space-y-2.5">
            {CONTENT_RULES.map((r) => (
              <li key={r} className="flex gap-3 text-sm leading-relaxed">
                <svg viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0 text-brand-600" fill="currentColor" aria-hidden>
                  <path fillRule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z" clipRule="evenodd" />
                </svg>
                <span>{r}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-xl bg-brand-50 px-4 py-3 text-sm leading-relaxed text-navy">
            Share the links with the organising team at the passport desk, or through the channel announced at the
            meetup, so they can be added to your passport.
          </p>
        </section>

        <section className="mt-12 border-t border-line pt-8" aria-labelledby="terms">
          <h2 id="terms" className="text-lg font-semibold">Terms and conditions</h2>
          <p className="mt-1 text-xs text-muted">Last updated {UPDATED}</p>
          <ol className="mt-5 space-y-5">
            {TERMS.map((t, i) => (
              <li key={t.title}>
                <h3 className="text-sm font-semibold">
                  {i + 1}. {t.title}
                </h3>
                {t.body.map((p) => (
                  <p key={p} className="mt-1.5 text-sm leading-relaxed text-muted">{p}</p>
                ))}
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-10 text-center">
          <Link href="/register" className="btn-primary h-11 px-6">Get your passport</Link>
        </div>
      </main>
    </div>
  );
}
