/** Passport levels and what each one unlocks. Shown on the guide and, in short, on the register page. */
export const LEVELS = [
  {
    name: "Sandbox",
    color: "#0891B2",
    how: "Your first meetup stamp",
    perks: ["Your Community Passport sticker", "First to hear about upcoming meetups"],
  },
  {
    name: "Incubating",
    color: "#2563EB",
    how: "Regular stamps and your first stories",
    perks: ["Community swag pack", "A shout-out on our socials", "An invite to volunteer at meetups"],
  },
  {
    name: "Graduated",
    color: "#6D28D9",
    how: "Consistent stamps and a body of stories",
    perks: ["Exclusive Graduated merch", "A featured member spotlight", "A chance to give a lightning talk or co-host a meetup"],
  },
];

/** A rubber-stamp style badge for a level (drawn at 104 px and scaled to `size`). */
export function LevelStamp({ name, color, tilt, size = 104 }: { name: string; color: string; tilt: number; size?: number }) {
  return (
    <div className="relative mx-auto shrink-0" style={{ width: size, height: size }}>
      <div
        className="absolute top-1/2 left-1/2 flex size-[104px] items-center justify-center rounded-full border-[3px] p-1.5"
        style={{ borderColor: color, color, transform: `translate(-50%, -50%) scale(${size / 104}) rotate(${tilt}deg)` }}
      >
        <div className="flex size-full flex-col items-center justify-center rounded-full border border-dashed text-center" style={{ borderColor: color }}>
          <span className="text-[8px] font-semibold tracking-[0.2em]">CNCG DELHI</span>
          <span className={`my-0.5 leading-none font-extrabold uppercase ${name.length > 8 ? "text-[11px] tracking-normal" : "text-[13px] tracking-wider"}`}>{name}</span>
          <span className="text-[10px] leading-none">★ ★ ★</span>
        </div>
      </div>
    </div>
  );
}
