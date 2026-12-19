import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { composeProfile, cardSize } from "./lib/compose";
import { renderLanguagesCard } from "./lib/cards/languages";
import { renderProjectsCard } from "./lib/cards/projects";
import { renderStatsCard } from "./lib/cards/stats";
import { renderWakaTimeCard } from "./lib/cards/wakatime";
import { renderWhoamiCard, type WhoamiData } from "./lib/cards/whoami";
import { fetchProfile, type ProfileData } from "./lib/github";
import { profileLogin } from "./lib/profile";
import { CARD_FULL, CARD_HALF } from "./lib/svg";
import { loadTokens, type Tokens } from "./lib/tokens";
import { fetchWakaTime, type WakaTimeData } from "./lib/wakatime";

const DEFAULT_OUT = "assets";

/** Static card text. Role and bio are Marco's wording (taken from the old README), confirmed at the gate. */
export const PROFILE: WhoamiData = {
  name: "Marco Pisco",
  role: "software developer and system administrator",
  bio: "From Portugal. I work with a lot of stuff day to day, mostly .NET and C#, and try to include a little bit of everything here.",
  site: "marcopisco.com",
};

const WIDE_FILE = "profile-wide.svg";
const NARROW_FILE = "profile-narrow.svg";
const PROFILE_TITLE = "Marco Pisco's GitHub profile";
const PROFILE_DESCRIPTION =
  "whoami, GitHub stats, top languages by public repositories, WakaTime coding time and pinned projects";

function cardHeight(svg: string): number {
  return cardSize(svg).height;
}

export type Deps = { profile: () => Promise<ProfileData>; wakatime: () => Promise<WakaTimeData>; tokens: Tokens; login?: string };

export type RenderResult = {
  files: Record<string, string>;
  /** Files to write only when no real data would be lost (the "no data" state of WakaTime). */
  placeholders: Record<string, string>;
  warnings: string[];
};

export async function renderAll(deps: Deps): Promise<RenderResult> {
  const profile = await deps.profile();
  let waka: WakaTimeData | null = null;
  const warnings: string[] = [];
  try {
    waka = await deps.wakatime();
  } catch (error) {
    warnings.push(`wakatime card not refreshed: ${error instanceof Error ? error.message : String(error)}`);
  }
  const stats = (min: number) => renderStatsCard(profile, deps.tokens, min);
  const languages = (min: number) => renderLanguagesCard(profile.languages, deps.tokens, min);
  const wakatime = (min: number) => renderWakaTimeCard(waka, deps.tokens, min);
  const projects = (min: number) => renderProjectsCard(profile.pinned, deps.tokens, deps.login ?? profileLogin(), min);
  // Wide rows: both cards of a row get the taller height, so the rows have no gaps.
  const rowHeight = (a: (min: number) => string, b: (min: number) => string) => Math.max(cardHeight(a(0)), cardHeight(b(0)));
  const firstRow = rowHeight(stats, languages);
  const secondRow = rowHeight(wakatime, projects);
  const compose = (rows: string[][], width: number) =>
    composeProfile({ rows, width, title: PROFILE_TITLE, description: PROFILE_DESCRIPTION, tokens: deps.tokens });
  const rendered = {
    [WIDE_FILE]: compose(
      [[renderWhoamiCard(PROFILE, deps.tokens)], [stats(firstRow), languages(firstRow)], [wakatime(secondRow), projects(secondRow)]],
      CARD_FULL,
    ),
    [NARROW_FILE]: compose(
      [[renderWhoamiCard(PROFILE, deps.tokens, "compact")], [stats(0)], [languages(0)], [wakatime(0)], [projects(0)]],
      CARD_HALF,
    ),
  };
  return waka === null ? { files: {}, placeholders: rendered, warnings } : { files: rendered, placeholders: {}, warnings };
}

export function writeChanged(dir: string, files: Record<string, string>): string[] {
  mkdirSync(dir, { recursive: true });
  const written: string[] = [];
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name);
    if (existsSync(path) && readFileSync(path, "utf8") === content) continue;
    writeFileSync(path, content);
    written.push(name);
  }
  return written;
}

/** The text a no-data profile contains; an older no-data profile may be replaced, real data never. */
const NO_DATA_MARKER = "no data yet";

/** Placeholders to write: the file is missing or is itself an older placeholder. */
export function usablePlaceholders(dir: string, placeholders: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(placeholders).filter(([name]) => {
      const path = join(dir, name);
      return !existsSync(path) || readFileSync(path, "utf8").includes(NO_DATA_MARKER);
    }),
  );
}

function readFixture<T>(name: string): T {
  return JSON.parse(readFileSync(join(import.meta.dir, "..", "fixtures", name), "utf8")) as T;
}

async function main(argv: string[]): Promise<number> {
  const offline = argv.includes("--offline");
  const outIndex = argv.indexOf("--out");
  const out = outIndex >= 0 ? (argv[outIndex + 1] ?? DEFAULT_OUT) : DEFAULT_OUT;
  const tokens = loadTokens();
  const login = profileLogin();

  let deps: Deps;
  if (offline) {
    deps = { tokens, profile: async () => readFixture<ProfileData>("github.json"), wakatime: async () => readFixture<WakaTimeData>("wakatime.json") };
  } else {
    const token = process.env["GITHUB_TOKEN"];
    if (!token) {
      console.error("GITHUB_TOKEN is not set");
      return 1;
    }
    deps = {
      tokens,
      login,
      profile: () => fetchProfile(login, token, fetch, new Date()),
      wakatime: () => fetchWakaTime(fetch),
    };
  }

  const { files, placeholders, warnings } = await renderAll(deps);
  for (const warning of warnings) console.warn(`warning: ${warning}`);
  const fresh = usablePlaceholders(out, placeholders);
  const written = writeChanged(out, { ...files, ...fresh });
  console.log(written.length === 0 ? "unchanged" : `updated: ${written.join(", ")}`);
  return 0;
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(`render failed: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    },
  );
}
