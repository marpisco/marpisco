import { expect, test } from "bun:test";
import { computeStreaks, type Day } from "../scripts/lib/streaks";

function days(start: string, counts: number[]): Day[] {
  const t0 = Date.parse(`${start}T00:00:00Z`);
  return counts.map((count, i) => ({ date: new Date(t0 + i * 86_400_000).toISOString().slice(0, 10), count }));
}

test("empty input", () => {
  expect(computeStreaks([], "2026-12-19")).toEqual({ current: 0, longest: 0 });
});
test("three active days ending today", () => {
  expect(computeStreaks(days("2026-12-17", [1, 2, 3]), "2026-12-19")).toEqual({ current: 3, longest: 3 });
});
test("three active days ending yesterday, today empty", () => {
  expect(computeStreaks(days("2026-12-16", [1, 2, 3, 0]), "2026-12-19")).toEqual({ current: 3, longest: 3 });
});
test("ending two days ago gives current 0", () => {
  expect(computeStreaks(days("2026-12-15", [1, 2, 3, 0, 0]), "2026-12-19")).toEqual({ current: 0, longest: 3 });
});
test("old run of 10 and a new run of 2", () => {
  const all = [...days("2026-01-01", Array(10).fill(1)), ...days("2026-12-18", [1, 1])];
  expect(computeStreaks(all, "2026-12-19")).toEqual({ current: 2, longest: 10 });
});
test("a date missing from the input breaks the streak", () => {
  const all = [...days("2026-12-15", [1, 1]), ...days("2026-12-18", [1, 1])];
  expect(computeStreaks(all, "2026-12-19")).toEqual({ current: 2, longest: 2 });
});
test("unsorted input gives the same answer", () => {
  const sorted = days("2026-12-10", [1, 1, 0, 1, 1, 1, 1, 1, 1, 1]);
  const shuffled = [...sorted].reverse();
  expect(computeStreaks(shuffled, "2026-12-19")).toEqual(computeStreaks(sorted, "2026-12-19"));
  expect(computeStreaks(sorted, "2026-12-19")).toEqual({ current: 7, longest: 7 });
});
test("today before the first day gives zero", () => {
  expect(computeStreaks(days("2026-12-17", [1, 2, 3]), "2026-12-01")).toEqual({ current: 0, longest: 0 });
});
test("days after today are ignored and longest is never below current", () => {
  const r = computeStreaks(days("2026-12-17", [1, 1, 1, 1, 1]), "2026-12-18");
  expect(r.current).toBe(2);
  expect(r.longest).toBeGreaterThanOrEqual(r.current);
});
test("zero contributions", () => {
  expect(computeStreaks(days("2026-12-10", [0, 0, 0]), "2026-12-12")).toEqual({ current: 0, longest: 0 });
});
