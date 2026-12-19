# Contributing

## Make it yours

This repository is a GitHub profile README generator. A scheduled GitHub Action renders two SVG cards (wide and narrow)
from your GitHub data and commits them under `assets/`. To use it for your own profile:

1. **Fork it, or copy it into a repository named after your username.** The renderer uses the repository owner
   (`GITHUB_REPOSITORY_OWNER`, set by GitHub Actions) as the account to describe. Outside Actions it falls back to
   `PROFILE_LOGIN` in `scripts/lib/profile.ts`.
2. **Write your own text.** The name, role, bio and site shown in the first card are the `PROFILE` constant in
   `scripts/render.ts`. The banner texts in `scripts/banners.ts` and the README itself are personal too.
3. **WakaTime card (optional).** The card reads JSON from a small stats API. Set the repository variable
   `WAKATIME_API_URL` (Settings, Secrets and variables, Actions, Variables) to your own deployment of
   https://github.com/marpisco/stats, which is a Cloudflare Worker you can deploy with one click. Without a working
   source the card shows "no data yet" and the rest of the profile still renders.
4. **Run it.** Enable Actions in your fork and start the `cards` workflow by hand. It needs no secrets: the built-in
   `GITHUB_TOKEN` is enough.

## Local development

- `bun install`
- `bun run typecheck` and `bun test`
- `bun scripts/render.ts --offline --out out/assets` renders the cards from the fixtures in `fixtures/`, with no network.
- `GITHUB_TOKEN=... GITHUB_REPOSITORY_OWNER=<login> bun scripts/render.ts` renders from live data.
- `bun run preview` serves the cards on a local page in light and dark.

Conventional Commits, and run the typecheck and the tests before pushing.
