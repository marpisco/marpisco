import { escapeXml } from "./svg";
import type { Tokens } from "./tokens";

/** Width and height of a rendered card (its root <svg> element). */
export function cardSize(svg: string): { width: number; height: number } {
  const match = /<svg[^>]* width="(\d+)" height="(\d+)"/.exec(svg);
  if (!match) throw new Error("not a card svg");
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** The drawing of a card without its <svg> wrapper, <title>, <desc> and background rect. */
export function cardInner(svg: string): string {
  return svg
    .replace(/^<svg[^>]*>\n/, "")
    .replace(/<title[\s\S]*?<\/title>\n/, "")
    .replace(/<desc[\s\S]*?<\/desc>\n/, "")
    .replace(/<rect width="\d+" height="\d+" fill="[^"]*"\/>\n/, "")
    .replace(/<\/svg>\n?$/, "");
}

/**
 * Lays rendered cards out in rows into one SVG with a single flat background. Cards of a row sit
 * side by side from the left, rows stack with no gap (the cards' own padding is the spacing).
 * A row is as tall as its tallest card; renderers pad cards to the same height beforehand.
 */
export function composeProfile(opts: { rows: string[][]; width: number; title: string; description: string; tokens: Tokens }): string {
  let y = 0;
  const groups: string[] = [];
  for (const row of opts.rows) {
    let x = 0;
    let rowHeight = 0;
    for (const card of row) {
      const size = cardSize(card);
      groups.push(`<g transform="translate(${x} ${y})">\n${cardInner(card)}</g>`);
      x += size.width;
      rowHeight = Math.max(rowHeight, size.height);
    }
    if (x > opts.width) throw new Error(`row is ${x} wide, the profile is ${opts.width}`);
    y += rowHeight;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.width}" height="${y}" viewBox="0 0 ${opts.width} ${y}" role="img" aria-labelledby="t d">
<title id="t">${escapeXml(opts.title)}</title>
<desc id="d">${escapeXml(opts.description)}</desc>
<rect width="${opts.width}" height="${y}" fill="${opts.tokens.bg}"/>
${groups.join("\n")}
</svg>
`;
}
