import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

const workflow = readFileSync(".github/workflows/cards.yml", "utf8");
const readme = readFileSync("README.md", "utf8");

test("runs on a schedule and by hand with write access to contents", () => {
  expect(workflow).toContain("schedule:");
  expect(workflow).toContain("workflow_dispatch:");
  expect(workflow).toContain("contents: write");
});

test("uses only the built-in token and no WakaTime key", () => {
  expect(workflow).toContain("secrets.GITHUB_TOKEN");
  expect(workflow).not.toMatch(/WAKATIME|waka-readme/);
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

test("the README is responsive: no width attributes, a compact whoami for phones", () => {
  expect(readme).not.toMatch(/<img [^>]*width=/);
  expect(readme).toContain('<source media="(max-width: 767px)" srcset="assets/whoami-compact.svg">');
  expect(readme).toContain("<picture>");
});

test("each pair of half cards sits in one paragraph on one line so they sit side by side", () => {
  const lines = readme.split("\n");
  const withBoth = (a: string, b: string) => lines.filter((l) => l.includes(`assets/${a}.svg`) && l.includes(`assets/${b}.svg`));
  expect(withBoth("stats", "languages")).toHaveLength(1);
  expect(withBoth("wakatime", "projects")).toHaveLength(1);
});

test("the README starts with the whoami card, has no banner and uses real alt text on every card", () => {
  expect(readme.trimStart().startsWith("<a href=\"https://marcopisco.com\"><picture>")).toBe(true);
  expect(readme).not.toContain("banner");
  expect(existsSync(".github/banner.svg")).toBe(false);
  const imgs = readme.match(/<img [^>]*>/g) ?? [];
  expect(imgs).toHaveLength(5);
  for (const tag of imgs) expect(tag).toMatch(/alt="[^"]{10,}"/);
});
