import { bannerSvg, type BannerVariant } from "./lib/banner";
import { loadTokens } from "./lib/tokens";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type BannerEntry = { repo: string; description: string };

/** The one table of banner texts (descriptions should match each repo's GitHub description). The profile repo has no banner. */
export const BANNERS: readonly BannerEntry[] = [
  { repo: "design", description: "Shared terminal-style design: tokens, CSS and helpers for marpisco sites" },
  { repo: "auth", description: "Sign-in for marpisco apps: passkeys and OIDC on Cloudflare Workers" },
  { repo: "ss", description: "Screenshot host: ShareX uploads, share links and a dashboard" },
  { repo: "stats", description: "Small API that serves my WakaTime stats to the website and the profile" },
  { repo: "marcopisco.com", description: "My personal website: terminal style, English and Portuguese" },
];

const WIDE_PATH = ".github/banner.svg";
const NARROW_PATH = ".github/banner-narrow.svg";
const BANNER_FILES: Record<BannerVariant, string> = { wide: "banner.svg", narrow: "banner-narrow.svg" };

/** Same switch as the profile README: narrow SVG below 768 px, wide above. */
export function bannerReadmeLine(repo: string): string {
  return `<picture><source media="(max-width: 767px)" srcset="${NARROW_PATH}"><img src="${WIDE_PATH}" alt="${repo} banner" width="100%"></picture>`;
}

const OLD_BANNER_LINE = /^(!\[[^\]]*\]\(\.github\/banner\.svg\)|<picture><source media="\(max-width: 767px\)" srcset="\.github\/banner-narrow\.svg">.*<\/picture>)$/;

/** Puts the responsive banner first: prepends it, or upgrades the old single-image line. Idempotent. */
export function ensureReadmeBanner(readme: string, repo: string): string {
  const line = bannerReadmeLine(repo);
  const first = readme.split("\n").find((l) => l.trim() !== "");
  if (first?.trim() === line) return readme;
  const rest = readme.replace(/^\s*\n/, "");
  if (first !== undefined && OLD_BANNER_LINE.test(first.trim())) {
    return rest.replace(/^[^\n]*\n?/, `${line}\n`);
  }
  return rest === "" ? `${line}\n` : `${line}\n\n${rest}`;
}

export function bannerFor(entry: BannerEntry, variant: BannerVariant = "wide"): string {
  return bannerSvg({ title: entry.repo, description: entry.description, tokens: loadTokens(), variant });
}

export function writeBanner(repoDir: string, entry: BannerEntry): void {
  const dir = join(repoDir, ".github");
  mkdirSync(dir, { recursive: true });
  for (const variant of Object.keys(BANNER_FILES) as BannerVariant[]) {
    writeFileSync(join(dir, BANNER_FILES[variant]), bannerFor(entry, variant));
  }
}

function main(argv: string[]): number {
  const targets = new Map<string, string>();
  let previewDir: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--repo") {
      const [repo, path] = (argv[++i] ?? "").split(/=(.*)/s);
      if (repo && path) targets.set(repo, path);
    } else if (argv[i] === "--preview-dir") previewDir = argv[++i];
  }
  let failed = false;
  for (const entry of BANNERS) {
    if (previewDir) {
      mkdirSync(previewDir, { recursive: true });
      writeFileSync(join(previewDir, `${entry.repo}.svg`), bannerFor(entry));
      writeFileSync(join(previewDir, `${entry.repo}-narrow.svg`), bannerFor(entry, "narrow"));
    }
    const dir = targets.get(entry.repo);
    if (dir === undefined) continue;
    if (!existsSync(dir)) {
      console.error(`skipped ${entry.repo}: ${dir} does not exist`);
      failed = true;
      continue;
    }
    writeBanner(dir, entry);
    const readme = join(dir, "README.md");
    if (existsSync(readme)) writeFileSync(readme, ensureReadmeBanner(readFileSync(readme, "utf8"), entry.repo));
    console.log(`banner written: ${entry.repo}`);
  }
  for (const repo of targets.keys()) if (!BANNERS.some((b) => b.repo === repo)) console.error(`unknown repo: ${repo}`);
  return failed ? 1 : 0;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
