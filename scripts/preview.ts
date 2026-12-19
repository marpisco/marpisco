import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadTokens } from "./lib/tokens";

const PORT_DEFAULT = 4173;
const CARDS = ["whoami", "stats", "languages", "wakatime", "projects"];

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const port = Number(arg("--port") ?? PORT_DEFAULT);
const cardsDir = arg("--cards-dir") ?? "assets";
const bannersDir = arg("--banners-dir") ?? "out/banners";
const tokens = loadTokens();

const img = (src: string, label: string) => `<figure><figcaption>${label}</figcaption><img src="${src}" alt="${label}"></figure>`;

function section(theme: string, background: string): string {
  const cards = CARDS.map((c) => img(`/cards/${c}.svg`, c)).join("");
  const banners = readdirSync(bannersDir)
    .filter((f) => f.endsWith(".svg"))
    .sort()
    .map((f) => img(`/banners/${f}`, `banner ${f}`))
    .join("");
  return `<section class="${theme}" style="background:${background}"><h2>${theme}</h2><div class="grid">${cards}${banners}</div></section>`;
}

const page = `<!doctype html><meta charset="utf-8"><title>cards preview</title>
<style>body{margin:0;font:14px monospace}section{padding:24px}.dark{color:#c9d1c9}.light{color:#1f2328}
.grid{display:flex;flex-wrap:wrap;gap:16px}figure{margin:0}figcaption{margin-bottom:4px;font-size:12px}img{display:block;max-width:100%}</style>
${section("dark", "#0d1117")}${section("light", "#ffffff")}
<!-- tokens bg ${tokens.bg} -->`;

Bun.serve({
  port,
  hostname: "127.0.0.1",
  fetch(req) {
    const { pathname } = new URL(req.url);
    const send = (dir: string, name: string) =>
      new Response(readFileSync(join(dir, name)), { headers: { "content-type": "image/svg+xml" } });
    try {
      if (pathname === "/") return new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } });
      const [, kind, name] = pathname.split("/");
      if (name && !name.includes("..") && kind === "cards") return send(cardsDir, name);
      if (name && !name.includes("..") && kind === "banners") return send(bannersDir, name);
    } catch {
      /* fall through */
    }
    return new Response("not found", { status: 404 });
  },
});
console.log(`preview on http://127.0.0.1:${port}`);
