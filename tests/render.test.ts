import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PROFILE, renderAll, usablePlaceholders, writeChanged, type Deps } from "../scripts/render";
import type { ProfileData } from "../scripts/lib/github";
import { renderLanguagesCard } from "../scripts/lib/cards/languages";
import { renderProjectsCard } from "../scripts/lib/cards/projects";
import { renderStatsCard } from "../scripts/lib/cards/stats";
import { renderWakaTimeCard } from "../scripts/lib/cards/wakatime";
import { renderWhoamiCard } from "../scripts/lib/cards/whoami";
import { PROFILE_LOGIN } from "../scripts/lib/profile";
import { assertWellFormedSvg } from "./helpers/xml";
import { loadTokens } from "../scripts/lib/tokens";
import type { WakaTimeData } from "../scripts/lib/wakatime";

const profile = JSON.parse(readFileSync("fixtures/github.json", "utf8")) as ProfileData;
const waka = JSON.parse(readFileSync("fixtures/wakatime.json", "utf8")) as WakaTimeData;
const deps = (over: Partial<Deps> = {}): Deps => ({
  profile: async () => profile,
  wakatime: async () => waka,
  tokens: loadTokens(),
  ...over,
});

test("renderAll returns the two profile files", async () => {
  const { files, warnings } = await renderAll(deps());
  expect(Object.keys(files).sort()).toEqual(["profile-narrow.svg", "profile-wide.svg"]);
  expect(warnings).toEqual([]);
  for (const svg of Object.values(files)) assertWellFormedSvg(svg);
});

test("renderAll twice gives identical output", async () => {
  expect((await renderAll(deps())).files).toEqual((await renderAll(deps())).files);
});

test("wakatime failure offers both files as no-data placeholders, warns and writes nothing real", async () => {
  const { files, warnings, placeholders } = await renderAll(deps({ wakatime: async () => { throw new Error("stats API answered 503"); } }));
  expect(files).toEqual({});
  expect(warnings).toHaveLength(1);
  expect(warnings[0]).toContain("503");
  expect(Object.keys(placeholders).sort()).toEqual(["profile-narrow.svg", "profile-wide.svg"]);
  expect(placeholders["profile-wide.svg"]).toContain("no data yet");
});

test("profile failure rejects", async () => {
  await expect(renderAll(deps({ profile: async () => { throw new Error("down"); } }))).rejects.toThrow("down");
});

test("writeChanged writes nothing when bytes are equal and returns only changed names", () => {
  const dir = mkdtempSync(join(tmpdir(), "cards-"));
  expect(writeChanged(dir, { "a.svg": "A", "b.svg": "B" }).sort()).toEqual(["a.svg", "b.svg"]);
  expect(writeChanged(dir, { "a.svg": "A", "b.svg": "B" })).toEqual([]);
  expect(writeChanged(dir, { "a.svg": "A", "b.svg": "B2" })).toEqual(["b.svg"]);
  expect(readFileSync(join(dir, "b.svg"), "utf8")).toBe("B2");
});

test("writeChanged creates the output directory", () => {
  const dir = join(mkdtempSync(join(tmpdir(), "cards-")), "nested", "assets");
  writeFileSync(join(mkdtempSync(join(tmpdir(), "x-")), "unused"), "");
  expect(writeChanged(dir, { "a.svg": "A" })).toEqual(["a.svg"]);
});

test("a missing GITHUB_TOKEN online run exits 1 with a clear message and no token-like text", () => {
  const env = { ...process.env };
  delete env["GITHUB_TOKEN"];
  const run = Bun.spawnSync(["bun", "scripts/render.ts", "--out", mkdtempSync(join(tmpdir(), "cards-"))], { env, stdout: "pipe", stderr: "pipe" });
  const output = `${run.stdout}${run.stderr}`;
  expect(run.exitCode).toBe(1);
  expect(output).toContain("GITHUB_TOKEN is not set");
  expect(output).not.toMatch(/gh[pousr]_[A-Za-z0-9]{20,}/);
});

test("an offline run writes the two profile files and a second run reports unchanged", () => {
  const out = join(mkdtempSync(join(tmpdir(), "cards-")), "assets");
  const first = Bun.spawnSync(["bun", "scripts/render.ts", "--offline", "--out", out], { stdout: "pipe", stderr: "pipe" });
  expect(first.exitCode).toBe(0);
  expect(String(first.stdout)).toContain("profile-wide.svg, profile-narrow.svg");
  const second = Bun.spawnSync(["bun", "scripts/render.ts", "--offline", "--out", out], { stdout: "pipe", stderr: "pipe" });
  expect(String(second.stdout).trim()).toBe("unchanged");
}, 30_000);

test("placeholders replace a missing file or an older placeholder, never real data", () => {
  const dir = mkdtempSync(join(tmpdir(), "cards-"));
  const placeholders = { "profile-wide.svg": "<svg>no data yet NEW</svg>" };
  expect(usablePlaceholders(dir, placeholders)).toEqual(placeholders);
  writeFileSync(join(dir, "profile-wide.svg"), "<svg>no data yet OLD</svg>");
  expect(usablePlaceholders(dir, placeholders)).toEqual(placeholders);
  writeFileSync(join(dir, "profile-wide.svg"), "<svg>22h 18m</svg>");
  expect(usablePlaceholders(dir, placeholders)).toEqual({});
});

const size = (svg: string) => ({ w: Number(/<svg[^>]* width="(\d+)"/.exec(svg)?.[1]), h: Number(/<svg[^>]* height="(\d+)"/.exec(svg)?.[1]) });

test("the wide profile is 800 wide and its height is whoami plus two rows of the taller card, no gaps", async () => {
  const { files } = await renderAll(deps());
  const { w, h } = size(files["profile-wide.svg"]!);
  const t = loadTokens();
  const hh = (svg: string) => size(svg).h;
  const whoami = hh(renderWhoamiCard(PROFILE, t));
  const row1 = Math.max(hh(renderStatsCard(profile, t)), hh(renderLanguagesCard(profile.languages, t)));
  const row2 = Math.max(hh(renderWakaTimeCard(waka, t)), hh(renderProjectsCard(profile.pinned, t, PROFILE_LOGIN)));
  expect(w).toBe(800);
  expect(h).toBe(whoami + row1 + row2);
});

test("the narrow profile is 400 wide and stacks the five cards in one column", async () => {
  const { files } = await renderAll(deps());
  const svg = files["profile-narrow.svg"]!;
  const t = loadTokens();
  const hh = (s: string) => size(s).h;
  const sum =
    hh(renderWhoamiCard(PROFILE, t, "compact")) +
    hh(renderStatsCard(profile, t)) +
    hh(renderLanguagesCard(profile.languages, t)) +
    hh(renderWakaTimeCard(waka, t)) +
    hh(renderProjectsCard(profile.pinned, t, PROFILE_LOGIN));
  expect(size(svg).w).toBe(400);
  expect(size(svg).h).toBe(sum);
  const fontSizes = [...svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
  expect(Math.min(...fontSizes)).toBeGreaterThanOrEqual(13);
});

test("each profile has one background, one title and shows every card", async () => {
  const { files } = await renderAll(deps());
  for (const svg of Object.values(files)) {
    expect(svg.match(/<svg/g)).toHaveLength(1);
    expect(svg.match(/<title/g)).toHaveLength(1);
    expect(svg.match(/<rect width="\d+" height="\d+" fill="#/g)).toHaveLength(1);
    const text = svg.replace(/<[^>]+>/g, "");
    for (const heading of ["$ whoami", "$ gh stats", "$ languages", "$ wakatime", "$ ls projects/"]) expect(text).toContain(heading);
  }
});

test("a placeholder profile keeps the full height of the real one", async () => {
  const real = (await renderAll(deps())).files;
  const { placeholders } = await renderAll(deps({ wakatime: async () => { throw new Error("503"); } }));
  expect(size(placeholders["profile-wide.svg"]!).h).toBeGreaterThan(0);
  expect(size(placeholders["profile-wide.svg"]!).w).toBe(size(real["profile-wide.svg"]!).w);
});
