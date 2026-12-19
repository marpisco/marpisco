import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderAll, usablePlaceholders, writeChanged, type Deps } from "../scripts/render";
import type { ProfileData } from "../scripts/lib/github";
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

test("renderAll returns the six files", async () => {
  const { files, warnings } = await renderAll(deps());
  expect(Object.keys(files).sort()).toEqual(["languages.svg", "projects.svg", "stats.svg", "wakatime.svg", "whoami-compact.svg", "whoami.svg"]);
  expect(warnings).toEqual([]);
});

test("renderAll twice gives identical output", async () => {
  expect((await renderAll(deps())).files).toEqual((await renderAll(deps())).files);
});

test("wakatime failure omits only wakatime.svg, warns and offers a no-data placeholder", async () => {
  const { files, warnings, placeholders } = await renderAll(deps({ wakatime: async () => { throw new Error("stats API answered 503"); } }));
  expect(Object.keys(files).sort()).toEqual(["languages.svg", "projects.svg", "stats.svg", "whoami-compact.svg", "whoami.svg"]);
  expect(warnings).toHaveLength(1);
  expect(warnings[0]).toContain("503");
  expect(placeholders["wakatime.svg"]).toContain("no data yet");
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

test("an offline run writes five cards and a second run reports unchanged", () => {
  const out = join(mkdtempSync(join(tmpdir(), "cards-")), "assets");
  const first = Bun.spawnSync(["bun", "scripts/render.ts", "--offline", "--out", out], { stdout: "pipe", stderr: "pipe" });
  expect(first.exitCode).toBe(0);
  expect(String(first.stdout)).toContain("updated:");
  const second = Bun.spawnSync(["bun", "scripts/render.ts", "--offline", "--out", out], { stdout: "pipe", stderr: "pipe" });
  expect(String(second.stdout).trim()).toBe("unchanged");
});

test("placeholders replace a missing file or an older placeholder, never real data", () => {
  const dir = mkdtempSync(join(tmpdir(), "cards-"));
  const placeholders = { "wakatime.svg": "<svg>no data yet NEW</svg>" };
  expect(usablePlaceholders(dir, placeholders)).toEqual(placeholders);
  writeFileSync(join(dir, "wakatime.svg"), "<svg>no data yet OLD</svg>");
  expect(usablePlaceholders(dir, placeholders)).toEqual(placeholders);
  writeFileSync(join(dir, "wakatime.svg"), "<svg>22h 18m</svg>");
  expect(usablePlaceholders(dir, placeholders)).toEqual({});
});

test("cards in the same README row share one height (the taller one's)", async () => {
  const { files } = await renderAll(deps());
  const h = (name: string) => Number(/ height="(\d+)"/.exec(files[name] ?? "")?.[1]);
  expect(h("stats.svg")).toBe(h("languages.svg"));
  expect(h("wakatime.svg")).toBe(h("projects.svg"));
  expect(h("stats.svg")).not.toBe(h("projects.svg"));
});

test("a placeholder wakatime card also matches the height of its neighbour", async () => {
  const { files, placeholders } = await renderAll(deps({ wakatime: async () => { throw new Error("503"); } }));
  const h = (svg: string) => Number(/ height="(\d+)"/.exec(svg)?.[1]);
  expect(h(placeholders["wakatime.svg"]!)).toBe(h(files["projects.svg"]!));
});
