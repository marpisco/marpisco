import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { assertWellFormedSvg } from "./helpers/xml";

const workflow = readFileSync(".github/workflows/cards.yml", "utf8");
const readme = readFileSync("README.md", "utf8");

test("runs on a schedule and by hand with write access to contents", () => {
  expect(workflow).toContain("schedule:");
  expect(workflow).toContain("workflow_dispatch:");
  expect(workflow).toContain("contents: write");
});

test("uses only the built-in token and no WakaTime key", () => {
  expect(workflow).toContain("secrets.GITHUB_TOKEN");
  expect(workflow).not.toMatch(/WAKATIME_(TOKEN|API_KEY)|waka-readme/);
  const secrets = workflow.match(/secrets\.[A-Za-z_]+/g) ?? [];
  expect(secrets.every((s) => s === "secrets.GITHUB_TOKEN")).toBe(true);
});

test("commits only when the assets changed", () => {
  expect(workflow).toContain("git status --porcelain assets");
  expect(workflow).toContain("chore(cards): refresh profile cards");
});

test("does not install the private design package", () => {
  expect(workflow).not.toContain("bun install");
});

test("the old waka-readme workflow is gone and the README has no third-party cards", () => {
  expect(existsSync(".github/workflows/waka-readme.yaml")).toBe(false);
  expect(readme).not.toContain("streak-stats.demolab.com");
  expect(readme).not.toContain("wakatime.com/badge");
  expect(readme).not.toContain("START_SECTION");
});

test("the README has no plain pinned-projects list below the cards", () => {
  expect(readme).not.toContain("Pinned projects:");
  expect(readme).not.toContain("https://github.com/marpisco/ClassLink");
  expect(readme).toContain("rendered daily by a GitHub Action");
});

test("the README is one responsive picture: narrow SVG for phones, wide SVG otherwise", () => {
  expect(readme).not.toMatch(/<img [^>]*width=/);
  expect(readme).toContain('<source media="(max-width: 767px)" srcset="assets/profile-narrow.svg">');
  expect(readme).toContain('<img src="assets/profile-wide.svg"');
  expect(readme.match(/<picture>/g)).toHaveLength(1);
  expect(readme.match(/<img /g)).toHaveLength(1);
});

test("the README has no banner and the single image has real alt text", () => {
  expect(readme).not.toContain("banner");
  expect(existsSync(".github/banner.svg")).toBe(false);
  expect(readme.match(/<img [^>]*>/)?.[0]).toMatch(/alt="[^"]{10,}"/);
});

test("the committed profile SVGs exist and are well formed", () => {
  for (const name of ["profile-wide", "profile-narrow"]) {
    const path = `assets/${name}.svg`;
    expect(existsSync(path)).toBe(true);
    assertWellFormedSvg(readFileSync(path, "utf8"));
  }
});

test("the stats API URL comes from an optional repository variable, never a secret", () => {
  expect(workflow).toContain("WAKATIME_API_URL: ${{ vars.WAKATIME_API_URL }}");
});