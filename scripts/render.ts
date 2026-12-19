import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderLanguagesCard } from "./lib/cards/languages";
import { renderProjectsCard } from "./lib/cards/projects";
import { renderStatsCard } from "./lib/cards/stats";
import { renderWakaTimeCard } from "./lib/cards/wakatime";
import { renderWhoamiCard, type WhoamiData } from "./lib/cards/whoami";
import { fetchProfile, type ProfileData } from "./lib/github";
import { PROFILE_LOGIN } from "./lib/profile";
import { loadTokens, type Tokens } from "./lib/tokens";
import { fetchWakaTime, type WakaTimeData } from "./lib/wakatime";

const DEFAULT_OUT = "assets";
const WAKATIME_FILE = "wakatime.svg";

/** Static card text. Role and bio are Marco's wording (taken from the old README), confirmed at the gate. */
export const PROFILE: WhoamiData = {
  name: "Marco Pisco",
  role: "software developer and system administrator",
  bio: "From Portugal. I work with a lot of stuff day to day, mostly .NET and C#, and try to include a little bit of everything here.",
  site: "marcopisco.com",
};

function cardHeight(svg: string): number {
  return Number(/<svg[^>]* height="(\d+)"/.exec(svg)?.[1]);
}

export type Deps = { profile: () => Promise<ProfileData>; wakatime: () => Promise<WakaTimeData>; tokens: Tokens };

export type RenderResult = {
  files: Record<string, string>;
  /** Cards to write only when no file of that name exists yet (the "no data" state). */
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
  // README rows: stats + languages, wakatime + projects. Both cards of a row get the taller height.
  const rowHeight = (a: (min: number) => string, b: (min: number) => string) => Math.max(cardHeight(a(0)), cardHeight(b(0)));
  const stats = (min: number) => renderStatsCard(profile, deps.tokens, min);
  const languages = (min: number) => renderLanguagesCard(profile.languages, deps.tokens, min);
  const wakatime = (min: number) => renderWakaTimeCard(waka, deps.tokens, min);
  const projects = (min: number) => renderProjectsCard(profile.pinned, deps.tokens, PROFILE_LOGIN, min);
  const firstRow = rowHeight(stats, languages);
  const secondRow = rowHeight(wakatime, projects);
  const files: Record<string, string> = {
    "whoami.svg": renderWhoamiCard(PROFILE, deps.tokens),
    "whoami-compact.svg": renderWhoamiCard(PROFILE, deps.tokens, "compact"),
    "stats.svg": stats(firstRow),
    "languages.svg": languages(firstRow),
    "projects.svg": projects(secondRow),
  };
  const placeholders: Record<string, string> = {};
  if (waka === null) placeholders[WAKATIME_FILE] = wakatime(secondRow);
  else files[WAKATIME_FILE] = wakatime(secondRow);
  return { files, placeholders, warnings };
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

/** The text every no-data card contains; an older no-data card may be replaced, real data never. */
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
      profile: () => fetchProfile(PROFILE_LOGIN, token, fetch, new Date()),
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
