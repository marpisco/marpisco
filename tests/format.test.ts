import { expect, test } from "bun:test";
import { compactNumber, formatDuration } from "../scripts/lib/format";

test("compactNumber", () => {
  expect(compactNumber(0)).toBe("0");
  expect(compactNumber(999)).toBe("999");
  expect(compactNumber(1000)).toBe("1k");
  expect(compactNumber(1234)).toBe("1.2k");
  expect(compactNumber(58234)).toBe("58.2k");
  expect(compactNumber(1_500_000)).toBe("1.5M");
});

test("formatDuration", () => {
  expect(formatDuration(80280)).toBe("22h 18m");
  expect(formatDuration(2400)).toBe("40m");
  expect(formatDuration(0)).toBe("0m");
  expect(formatDuration(59)).toBe("0m");
  expect(formatDuration(3600)).toBe("1h 0m");
});
