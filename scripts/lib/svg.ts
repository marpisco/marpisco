import type { Tokens } from "./tokens";

export const FONT_FAMILY = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
export const CHAR_WIDTH_EM = 0.6;

/**
 * Intrinsic card sizes. GitHub applies max-width: 100% to images, so on a phone a card shrinks to the
 * screen width (400 is close to it, text stays readable) and on desktop two half cards side by side fit
 * the README column (about 800-900 px).
 */
export const CARD_HALF = 400;
export const CARD_FULL = CARD_HALF * 2;

/** Space the `$ command` prompt line takes above the content. */
export const HEADER_HEIGHT = 34;
export const PAD = 24;
export const ROW_HEIGHT = 26;
export const FONT_SIZE = 13;
export const TITLE_SIZE = 14;
export const TRACK_HEIGHT = 8;

export function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Cuts to maxChars code points, ending with an ellipsis when something was removed. */
export function truncate(text: string, maxChars: number): string {
  const chars = [...text];
  if (chars.length <= maxChars) return text;
  if (maxChars <= 0) return "";
  return `${chars.slice(0, maxChars - 1).join("")}…`;
}

/** How many monospace characters of `size` px fit in `widthPx`. */
export function maxChars(widthPx: number, size: number = FONT_SIZE): number {
  return Math.max(0, Math.floor(widthPx / (size * CHAR_WIDTH_EM)));
}

/** Total card height for content that ends `contentBottom` px below the content origin. */
export function frameHeight(contentBottom: number): number {
  return PAD + HEADER_HEIGHT + contentBottom + PAD;
}

export function contentWidth(width: number): number {
  return width - PAD * 2;
}

export function textRow(opts: {
  x: number;
  y: number;
  text: string;
  fill: string;
  size?: number;
  weight?: number;
  anchor?: "start" | "end";
}): string {
  const size = opts.size ?? FONT_SIZE;
  const weight = opts.weight === undefined ? "" : ` font-weight="${opts.weight}"`;
  const anchor = opts.anchor === "end" ? ' text-anchor="end"' : "";
  return `<text x="${opts.x}" y="${opts.y}" font-family="${FONT_FAMILY}" font-size="${size}"${weight}${anchor} fill="${opts.fill}">${escapeXml(opts.text)}</text>`;
}

/** A track with a fill of `percent` (clamped to 0-100; 0 draws only the track). */
export function barRow(opts: { x: number; y: number; width: number; percent: number; fill: string; track: string }): string {
  const percent = Number.isFinite(opts.percent) ? Math.min(100, Math.max(0, opts.percent)) : 0;
  const track = `<rect x="${opts.x}" y="${opts.y}" width="${opts.width}" height="${TRACK_HEIGHT}" rx="4" fill="${opts.track}"/>`;
  if (percent === 0) return track;
  const filled = Math.round(opts.width * percent) / 100;
  return `${track}<rect x="${opts.x}" y="${opts.y}" width="${filled}" height="${TRACK_HEIGHT}" rx="4" fill="${opts.fill}"/>`;
}

/** The website's section header: a green `$` and the command, in the card's text color. */
export function promptLine(opts: { x: number; y: number; command: string; size: number; weight?: number; tokens: Tokens }): string {
  const weight = opts.weight === undefined ? "" : ` font-weight="${opts.weight}"`;
  return `<text x="${opts.x}" y="${opts.y}" font-family="${FONT_FAMILY}" font-size="${opts.size}"${weight} fill="${opts.tokens.text}"><tspan fill="${opts.tokens.accent}">$ </tspan>${escapeXml(opts.command)}</text>`;
}

/**
 * One section of the website as an image: a flat dark background (needed on GitHub's light theme), a
 * `$ command` prompt line and `body` below it. No window chrome, border or title bar. Body
 * coordinates start at the content origin. No timestamps: the same input always gives the same bytes.
 */
export function cardFrame(opts: {
  title: string;
  width: number;
  height: number;
  /** Pads the card to at least this height (flat background), so a row of cards lines up. */
  minHeight?: number;
  body: string;
  tokens: Tokens;
  description: string;
}): string {
  const { width, tokens: t } = opts;
  const height = Math.max(opts.height, opts.minHeight ?? 0);
  const title = escapeXml(opts.title);
  const description = escapeXml(opts.description);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t d">
<title id="t">$ ${title}</title>
<desc id="d">${description}</desc>
<rect width="${width}" height="${height}" fill="${t.bg}"/>
${promptLine({ x: PAD, y: PAD + 14, command: opts.title, size: TITLE_SIZE, tokens: t })}
<g transform="translate(${PAD} ${PAD + HEADER_HEIGHT})">
${opts.body}
</g>
</svg>
`;
}

export function safeColor(color: string | null | undefined, fallback: string): string {
  return color !== null && color !== undefined && /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : fallback;
}

/** Word wrap to `max` characters per line; the last allowed line ends with an ellipsis when text remains. */
export function wrapLines(text: string, max: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter((w) => w !== "").map((w) => truncate(w, max));
  const lines: string[] = [];
  for (const word of words) {
    const current = lines.at(-1);
    if (current !== undefined && [...current].length + 1 + [...word].length <= max) lines[lines.length - 1] = `${current} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines - 1);
  return [...kept, truncate(lines.slice(maxLines - 1).join(" "), max)];
}
