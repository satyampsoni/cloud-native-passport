import type { ContributionKind } from "@/lib/contributions";
import type { CommunityStats, LeaderRow } from "./types";

/** Aggregates raw contributions and check-ins into the organisers' community dashboard. */
export function buildCommunityStats(
  people: Map<string, { name: string; passportNumber: string }>,
  contributions: { id: string; attendeeId: string; kind: ContributionKind; url: string; createdAt: string }[],
  checkIns: string[],
  events: number,
): CommunityStats {
  const rows = new Map<string, LeaderRow>();
  const row = (attendeeId: string) => {
    let r = rows.get(attendeeId);
    if (!r) {
      const p = people.get(attendeeId);
      if (!p) return null; // deleted attendee
      r = { attendeeId, name: p.name, passportNumber: p.passportNumber, contributions: 0, byKind: {}, events: 0 };
      rows.set(attendeeId, r);
    }
    return r;
  };
  for (const c of contributions) {
    const r = row(c.attendeeId);
    if (!r) continue;
    r.contributions++;
    r.byKind[c.kind] = (r.byKind[c.kind] ?? 0) + 1;
  }
  let checkInCount = 0;
  for (const id of checkIns) {
    const r = row(id);
    if (!r) continue;
    r.events++;
    checkInCount++;
  }
  const recent = contributions
    .filter((c) => people.has(c.attendeeId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => ({ ...c, name: people.get(c.attendeeId)!.name, passportNumber: people.get(c.attendeeId)!.passportNumber }));
  const all = [...rows.values()];
  return {
    people: all,
    recent,
    totals: {
      contributions: recent.length,
      contributors: all.filter((r) => r.contributions > 0).length,
      checkIns: checkInCount,
      events,
    },
  };
}
