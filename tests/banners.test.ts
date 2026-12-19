import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BANNERS, bannerFor, bannerReadmeLine, ensureReadmeBanner, writeBanner } from "../scripts/banners";
import { bannerSvg } from "../scripts/lib/banner";
import { loadTokens } from "../scripts/lib/tokens";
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

test("ensureReadmeBanner upgrades the old single-image line to the responsive picture", () => {
  const old = "![design](.github/banner.svg)\n\n# Title\n";
  const out = ensureReadmeBanner(old, "design");
  expect(out).toBe(`${bannerReadmeLine("design")}\n\n# Title\n`);
  expect(out).toContain('media="(max-width: 767px)" srcset=".github/banner-narrow.svg"');
  expect(out).toContain('src=".github/banner.svg"');
  expect(out).toContain('width="100%"');
});

test("ensureReadmeBanner replaces an earlier picture line without a width", () => {
  const prev = '<picture><source media="(max-width: 767px)" srcset=".github/banner-narrow.svg"><img src=".github/banner.svg" alt="x banner"></picture>\n\n# T\n';
  expect(ensureReadmeBanner(prev, "x")).toBe(`${bannerReadmeLine("x")}\n\n# T\n`);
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
  expect(svg).toBe(bannerFor(entry));
  assertWellFormedSvg(svg);
  const narrow = readFileSync(join(dir, ".github", "banner-narrow.svg"), "utf8");
  expect(narrow).toBe(bannerFor(entry, "narrow"));
  assertWellFormedSvg(narrow);
  expect(svg).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
});

const tokens = loadTokens();
const plain = (svg: string) => svg.replace(/<[^>]+>/g, "");

test("banner is a flat terminal prompt line plus a comment line, with no window chrome", () => {
  const svg = bannerSvg({ title: "design", description: "Shared design", tokens });
  assertWellFormedSvg(svg);
  expect(plain(svg)).toContain("$ design");
  expect(plain(svg)).toContain("# Shared design");
  expect(svg).toContain(tokens.bg);
  expect(svg).not.toContain("<circle");
  expect(svg).not.toContain("<path");
  expect(svg).not.toContain("stroke");
  expect(svg).not.toContain("rx=");
  expect(svg.match(/<rect/g)).toHaveLength(1);
});

test("banner wraps a long description and grows taller, never exceeding its width", () => {
  const short = bannerSvg({ title: "x", description: "short", tokens });
  const long = bannerSvg({ title: "x", description: "word ".repeat(40), tokens });
  const h = (svg: string) => Number(/ height="(\d+)"/.exec(svg)?.[1]);
  expect(h(long)).toBeGreaterThan(h(short));
  assertWellFormedSvg(long);
});

test("banner escapes title and description", () => {
  const svg = bannerSvg({ title: "a&b", description: "<c>", tokens });
  assertWellFormedSvg(svg);
  expect(plain(svg)).toContain("$ a&amp;b");
});

test("narrow banner is 400 px wide, wraps up to three lines and has no window chrome", () => {
  const svg = bannerSvg({ title: "stats", description: BANNERS.find((b) => b.repo === "stats")!.description, tokens, variant: "narrow" });
  assertWellFormedSvg(svg);
  expect(svg).toContain('width="400"');
  expect(svg).toContain('viewBox="0 0 400 ');
  expect(plain(svg)).toContain("$ stats");
  expect(plain(svg)).toContain("# Small API");
  expect(svg).not.toContain("<circle");
  expect(svg).not.toContain("stroke");
  expect(svg).not.toContain("rx=");
  expect(svg.match(/<rect/g)).toHaveLength(1);
  const widths = [...svg.matchAll(/<text [^>]*>(.*?)<\/text>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, "").length * 14 * 0.6);
  for (const w of widths) expect(w).toBeLessThanOrEqual(400 - 48 + 1);
});

test("wide banner is 888 px wide by default", () => {
  expect(bannerSvg({ title: "x", description: "y", tokens })).toContain('width="888"');
});
