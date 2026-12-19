import { expect, test } from "bun:test";
import { bannerSvg } from "@marpisco/design";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BANNERS, bannerReadmeLine, ensureReadmeBanner, writeBanner } from "../scripts/banners";
import { assertWellFormedSvg } from "./helpers/xml";

test("BANNERS has the five repos exactly once (the profile repo has no banner)", () => {
  expect(BANNERS.map((b) => b.repo).sort()).toEqual(["auth", "design", "marcopisco.com", "ss", "stats"]);
});

test("every description is non-empty and under 100 characters", () => {
  for (const b of BANNERS) {
    expect(b.description.length).toBeGreaterThan(0);
    expect(b.description.length).toBeLessThan(100);
  }
});

test("ensureReadmeBanner prepends once and is idempotent", () => {
  const once = ensureReadmeBanner("# Title\n\ntext\n", "design");
  expect(once.startsWith(`${bannerReadmeLine("design")}\n\n# Title`)).toBe(true);
  expect(ensureReadmeBanner(once, "design")).toBe(once);
});

test("ensureReadmeBanner handles a leading blank line and an empty README", () => {
  expect(ensureReadmeBanner("\n\n# Title\n", "ss")).toBe(`${bannerReadmeLine("ss")}\n\n# Title\n`);
  expect(ensureReadmeBanner(`\n${bannerReadmeLine("ss")}\n\nx`, "ss")).toBe(`\n${bannerReadmeLine("ss")}\n\nx`);
  expect(ensureReadmeBanner("", "ss")).toBe(`${bannerReadmeLine("ss")}\n`);
});

test("writeBanner writes bannerSvg output, creates .github and is well formed", () => {
  const dir = mkdtempSync(join(tmpdir(), "banner-"));
  const entry = BANNERS[0]!;
  writeBanner(dir, entry);
  const file = join(dir, ".github", "banner.svg");
  expect(existsSync(file)).toBe(true);
  const svg = readFileSync(file, "utf8");
  expect(svg).toBe(bannerSvg({ title: entry.repo, description: entry.description }));
  assertWellFormedSvg(svg);
  expect(svg).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
});
