import { bannerSvg } from "@marpisco/design";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export type BannerEntry = { repo: string; description: string };

/**
 * The one table of banner texts. `bannerSvg` prefixes the title with `marpisco/` in the window bar and
 * prints it after the prompt, so `repo` is passed as the title as it is. Descriptions match each
 * repo's GitHub description.
 */
export const BANNERS: readonly BannerEntry[] = [
  { repo: "design", description: "Shared terminal-style design: tokens, CSS and helpers for marpisco sites" },
  { repo: "auth", description: "Sign-in for marpisco apps: passkeys and OIDC on Cloudflare Workers" },
  { repo: "ss", description: "Screenshot host: ShareX uploads, share links and a dashboard" },
  { repo: "stats", description: "Small API that serves my WakaTime stats to the website and the profile" },
  { repo: "marcopisco.com", description: "My personal website: terminal style, English and Portuguese" },
  { repo: "marpisco", description: "Profile README: GitHub stats, languages, WakaTime and projects" },
];

const BANNER_PATH = ".github/banner.svg";

export function bannerReadmeLine(repo: string): string {
  return `![${repo} banner](${BANNER_PATH})`;
}

/** Prepends the banner image unless the first non-empty line already is that image. */
export function ensureReadmeBanner(readme: string, repo: string): string {
  const line = bannerReadmeLine(repo);
  const first = readme.split("\n").find((l) => l.trim() !== "");
  if (first?.trim() === line) return readme;
  const rest = readme.replace(/^\s*\n/, "");
  return rest === "" ? `${line}\n` : `${line}\n\n${rest}`;
}

export function bannerFor(entry: BannerEntry): string {
  return bannerSvg({ title: entry.repo, description: entry.description });
}

export function writeBanner(repoDir: string, entry: BannerEntry): void {
  const dir = join(repoDir, ".github");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "banner.svg"), bannerFor(entry));
}

function main(argv: string[]): number {
  const targets = new Map<string, string>();
  let previewDir: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--self") targets.set("marpisco", resolve("."));
    else if (argv[i] === "--repo") {
      const [repo, path] = (argv[++i] ?? "").split(/=(.*)/s);
      if (repo && path) targets.set(repo, path);
    } else if (argv[i] === "--preview-dir") previewDir = argv[++i];
  }
  let failed = false;
  for (const entry of BANNERS) {
    if (previewDir) {
      mkdirSync(previewDir, { recursive: true });
      writeFileSync(join(previewDir, `${entry.repo}.svg`), bannerFor(entry));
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
