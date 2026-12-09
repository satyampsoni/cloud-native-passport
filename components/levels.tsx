/** Passport levels and what each one unlocks. Shown on the guide and, in short, on the register page. */
export const LEVELS = [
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

/** A rubber-stamp style badge for a level (drawn at 104 px and scaled to `size`). */
export function LevelStamp({ name, color, tilt, size = 104 }: { name: string; color: string; tilt: number; size?: number }) {
  return (
    <div className="mx-auto shrink-0" style={{ width: size, height: size }}>
      <div
        className="flex size-[104px] origin-top-left items-center justify-center rounded-full border-[3px] p-1.5"
        style={{ borderColor: color, color, transform: `scale(${size / 104}) rotate(${tilt}deg)` }}
      >
        <div className="flex size-full flex-col items-center justify-center rounded-full border border-dashed text-center" style={{ borderColor: color }}>
          <span className="text-[8px] font-semibold tracking-[0.2em]">CNCG DELHI</span>
          <span className="my-0.5 text-[13px] leading-none font-extrabold tracking-wider uppercase">{name}</span>
          <span className="text-[10px] leading-none">★ ★ ★</span>
        </div>
      </div>
    </div>
  );
}
