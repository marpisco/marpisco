import { FONT_FAMILY, PAD, escapeXml, maxChars, promptLine, truncate, wrapLines } from "./svg";
import type { Tokens } from "./tokens";

const WIDTH = 640;
const TITLE_SIZE = 36;
const DESCRIPTION_SIZE = 16;
const DESCRIPTION_LINES = 2;
const LINE = 24;

/**
 * Repo banner in the website's look: a flat dark background, a green \`$ repo\` prompt line and a
 * \`# description\` comment line. No window chrome. 640 px wide so it stays readable when GitHub
 * shrinks it to a phone screen.
 */
export function bannerSvg(opts: { title: string; description: string; tokens: Tokens }): string {
  const t = opts.tokens;
  const title = truncate(opts.title, maxChars(WIDTH - PAD * 2, TITLE_SIZE) - 2);
  const lines = wrapLines(`# ${opts.description}`, maxChars(WIDTH - PAD * 2, DESCRIPTION_SIZE), DESCRIPTION_LINES);
  const titleY = PAD + TITLE_SIZE;
  const firstLineY = titleY + 34;
  const height = firstLineY + (lines.length - 1) * LINE + PAD + 4;
  const text = lines
    .map((line, i) => {
      const y = firstLineY + i * LINE;
      const body = i === 0 && line.startsWith("# ") ? `<tspan fill="${t.stack}"># </tspan>${escapeXml(line.slice(2))}` : escapeXml(line);
      return `<text x="${PAD}" y="${y}" font-family="${FONT_FAMILY}" font-size="${DESCRIPTION_SIZE}" fill="${t.subtle}">${body}</text>`;
    })
    .join("\n");
  const label = escapeXml(`${opts.title}: ${opts.description}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-label="${label}">
<rect width="${WIDTH}" height="${height}" fill="${t.bg}"/>
${promptLine({ x: PAD, y: titleY, command: title, size: TITLE_SIZE, weight: 700, tokens: { ...t, text: t.heading } })}
${text}
</svg>
`;
}
