export type Day = { date: string; count: number };

const DAY_MS = 86_400_000;

function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
}

/**
 * A streak is consecutive calendar days with count > 0. Current ends on `today`, or on yesterday when
 * today has no contributions yet. Days after `today` are ignored. Longest is never below current.
 */
export function computeStreaks(days: readonly Day[], today: string): { current: number; longest: number } {
  const todayNumber = dayNumber(today);
  const active = [...new Set(days.filter((d) => d.count > 0 && dayNumber(d.date) <= todayNumber).map((d) => dayNumber(d.date)))].sort(
    (a, b) => a - b,
  );
  let longest = 0;
  let run = 0;
  let previous: number | undefined;
  for (const n of active) {
    run = previous !== undefined && n === previous + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = n;
  }
  // `run` now is the streak ending on the last active day.
  const last = active.at(-1);
  const current = last !== undefined && last >= todayNumber - 1 ? run : 0;
  return { current, longest: Math.max(longest, current) };
}
