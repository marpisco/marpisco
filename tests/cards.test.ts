import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderLanguagesCard } from "../scripts/lib/cards/languages";
import { EXTERNAL_COLOR, renderProjectsCard } from "../scripts/lib/cards/projects";
import { renderStatsCard } from "../scripts/lib/cards/stats";
import { renderWakaTimeCard } from "../scripts/lib/cards/wakatime";
import { renderWhoamiCard } from "../scripts/lib/cards/whoami";
import type { ProfileData } from "../scripts/lib/github";
import { CHAR_WIDTH_EM, PAD } from "../scripts/lib/svg";
import { loadTokens } from "../scripts/lib/tokens";
import type { WakaTimeData } from "../scripts/lib/wakatime";
import { assertWellFormedSvg } from "./helpers/xml";

const tokens = loadTokens();
const profile = JSON.parse(readFileSync("fixtures/github.json", "utf8")) as ProfileData;
const waka = JSON.parse(readFileSync("fixtures/wakatime.json", "utf8")) as WakaTimeData;
const whoamiData = {
  name: "Marco Pisco",
  role: "software developer and system administrator",
  bio: "From Portugal. I work with a lot of stuff on my day-to-day, mostly .NET and C#, and try to include a little bit of everything.",
  site: "marcopisco.com",
};

const cards: [string, string, () => string][] = [
  ["whoami", "whoami", () => renderWhoamiCard(whoamiData, tokens)],
  ["whoami compact", "whoami", () => renderWhoamiCard(whoamiData, tokens, "compact")],
  ["gh stats", "gh stats", () => renderStatsCard(profile, tokens)],
  ["languages", "languages", () => renderLanguagesCard(profile.languages, tokens)],
  ["wakatime", "wakatime", () => renderWakaTimeCard(waka, tokens)],
  ["ls projects/", "ls projects/", () => renderProjectsCard(profile.pinned, tokens)],
];

function unescapeXml(s: string): string {
  return s.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&amp;", "&");
}

/** Every <text> must stay inside the frame: start-anchored ends before the right padding, end-anchored starts after the left one. */
function assertTextInsideFrame(svg: string): void {
  const width = Number(/<svg[^>]* width="(\d+)"/.exec(svg)?.[1]);
  const inBody = svg.slice(svg.indexOf("<g transform"));
  for (const m of inBody.matchAll(/<text x="([\d.]+)"[^>]*font-size="([\d.]+)"([^>]*)>([^<]*)<\/text>/g)) {
    const x = Number(m[1]) + PAD;
    const length = [...unescapeXml(m[4] ?? "")].length * Number(m[2]) * CHAR_WIDTH_EM;
    if ((m[3] ?? "").includes('text-anchor="end"')) expect(x - length).toBeGreaterThanOrEqual(PAD - 1);
    else expect(x + length).toBeLessThanOrEqual(width - PAD + 1);
  }
}

for (const [name, command, render] of cards) {
  test(`${name}: well formed, titled, deterministic, inside its frame`, () => {
    const svg = render();
    assertWellFormedSvg(svg);
    expect(svg.replace(/<[^>]+>/g, "")).toContain(`$ ${command}`);
    expect(render()).toBe(svg);
    expect(svg).not.toContain("null");
    expect(svg).not.toContain("undefined");
    expect(svg).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
    assertTextInsideFrame(svg);
  });
}

test("whoami wraps a long bio to two lines at most and ends with an ellipsis", () => {
  const svg = renderWhoamiCard({ ...whoamiData, bio: "word ".repeat(100) }, tokens);
  assertWellFormedSvg(svg);
  assertTextInsideFrame(svg);
  expect(svg).toContain("…");
  expect(svg.match(/word/g)?.length).toBeLessThan(60);
});

test("whoami escapes its fields", () => {
  const svg = renderWhoamiCard({ ...whoamiData, name: "A & <B>" }, tokens);
  assertWellFormedSvg(svg);
  expect(svg).toContain("A &amp; &lt;B&gt;");
});

test("stats shows 1.2k for 1234 stars and the streaks", () => {
  const svg = renderStatsCard(profile, tokens);
  expect(svg).toContain(">1.2k<");
  expect(svg).toContain(">12<");
  expect(svg).toContain(">87<");
});

test("languages bars never exceed the track and unknown colors fall back", () => {
  const svg = renderLanguagesCard([{ name: "X", color: null, repos: 1, percent: 140 }, { name: "Y", color: 'bad"', repos: 1, percent: 5 }], tokens);
  assertWellFormedSvg(svg);
  const widths = [...svg.matchAll(/<rect x="0" y="[\d.]+" width="([\d.]+)" height="8"/g)].map((m) => Number(m[1]));
  const track = Math.max(...widths);
  expect(widths.every((w) => w <= track)).toBe(true);
  expect(svg).not.toContain('bad"');
});

test("languages card says it is weighted by repos", () => {
  expect(renderLanguagesCard(profile.languages, tokens)).toContain("by public repos");
});

test("languages with no data renders a muted no data line", () => {
  const svg = renderLanguagesCard([], tokens);
  assertWellFormedSvg(svg);
  expect(svg).toContain("no data yet");
});

test("wakatime shows the week total, the all time start and Other by name", () => {
  const svg = renderWakaTimeCard(waka, tokens);
  expect(svg).toContain("22h 18m");
  expect(svg).toContain("since 2024-01-18");
  expect(svg).toContain(">Other<");
});

test("wakatime without data renders the no data state", () => {
  const svg = renderWakaTimeCard(null, tokens);
  assertWellFormedSvg(svg);
  expect(svg.replace(/<[^>]+>/g, "")).toContain("$ wakatime");
  expect(svg).toContain("no data yet");
});

test("projects: null description, escaping, long name and empty list", () => {
  const svg = renderProjectsCard(profile.pinned, tokens);
  expect(svg).not.toContain("null");
  expect(svg).toContain("A &amp; B &lt;c&gt;");
  expect(svg).toContain("…");
  expect(svg).toContain("★ 1.2k");
  const empty = renderProjectsCard([], tokens);
  assertWellFormedSvg(empty);
  expect(empty).toContain("nothing pinned yet");
});

const widthOf = (svg: string) => Number(/<svg[^>]* width="(\d+)"/.exec(svg)?.[1]);
const heightOf = (svg: string) => Number(/<svg[^>]* height="(\d+)"/.exec(svg)?.[1]);

test("intrinsic widths: half cards 400, whoami 800 wide and 400 compact", () => {
  expect(widthOf(renderStatsCard(profile, tokens))).toBe(400);
  expect(widthOf(renderLanguagesCard(profile.languages, tokens))).toBe(400);
  expect(widthOf(renderWakaTimeCard(waka, tokens))).toBe(400);
  expect(widthOf(renderProjectsCard(profile.pinned, tokens))).toBe(400);
  expect(widthOf(renderWhoamiCard(whoamiData, tokens))).toBe(800);
  expect(widthOf(renderWhoamiCard(whoamiData, tokens, "compact"))).toBe(400);
});

test("every text is at least 13 SVG units so it stays readable when scaled to a phone", () => {
  for (const [, , render] of cards) {
    for (const m of render().matchAll(/font-size="([\d.]+)"/g)) expect(Number(m[1])).toBeGreaterThanOrEqual(13);
  }
});

test("compact whoami wraps the bio on more lines than the wide one", () => {
  const lines = (svg: string) => svg.split("\n").filter((l) => l.includes(tokens.text) && l.includes("<text") && !l.includes("<tspan")).length;
  expect(lines(renderWhoamiCard(whoamiData, tokens, "compact"))).toBeGreaterThan(lines(renderWhoamiCard(whoamiData, tokens)));
  expect(lines(renderWhoamiCard({ ...whoamiData, bio: "word ".repeat(200) }, tokens, "compact"))).toBeLessThanOrEqual(4);
});

test("heights follow the content", () => {
  const one = renderProjectsCard(profile.pinned.slice(0, 1), tokens);
  const six = renderProjectsCard(profile.pinned, tokens);
  expect(heightOf(one)).toBeLessThan(heightOf(six));
  expect(heightOf(renderProjectsCard([], tokens))).toBeLessThan(130);
  expect(heightOf(renderWakaTimeCard(null, tokens))).toBeLessThan(130);
  expect(heightOf(renderLanguagesCard([], tokens))).toBeLessThan(130);
  expect(heightOf(renderWakaTimeCard(waka, tokens))).toBeGreaterThan(heightOf(renderWakaTimeCard({ ...waka, lastWeek: { ...waka.lastWeek, languages: [] } }, tokens)));
});

test("no card has window chrome", () => {
  for (const [, , render] of cards) {
    const svg = render();
    expect(svg).not.toContain("<circle cx=\"24\"");
    expect(svg).not.toContain(tokens.surface);
    expect(svg).not.toMatch(/<rect[^>]*stroke=/);
    expect(svg).not.toMatch(/<rect x="0.5"/);
  }
});

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

test("external pinned repos show owner/name in a darker green that passes AA; own repos are unchanged", () => {
  const own = { ...profile.pinned[0]!, owner: "marpisco", name: "mine" };
  const external = { ...profile.pinned[0]!, owner: "someone", name: "theirs" };
  const svg = renderProjectsCard([own, external], tokens);
  assertWellFormedSvg(svg);
  expect(svg).toContain(">someone/theirs<");
  expect(svg).toContain(">mine<");
  expect(svg).not.toContain("marpisco/mine");
  const fillOf = (name: string) => new RegExp(`fill="(#[0-9a-f]{6})">${name}<`).exec(svg)?.[1];
  expect(fillOf("mine")).toBe(tokens.accent);
  expect(fillOf("someone/theirs")).toBe(EXTERNAL_COLOR);
  expect(luminance(EXTERNAL_COLOR)).toBeLessThan(luminance(tokens.accent));
  expect(contrast(EXTERNAL_COLOR, tokens.bg)).toBeGreaterThanOrEqual(4.5);
});
