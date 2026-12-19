import { FONT_FAMILY, PAD, escapeXml, maxChars, promptLine, truncate, wrapLines } from "./svg";
import type { Tokens } from "./tokens";

export type BannerVariant = "wide" | "narrow";

type Layout = { width: number; titleSize: number; descriptionSize: number; descriptionLines: number; line: number };

/** Narrow is 400 px like the profile's narrow SVG, so GitHub shows it near 1:1 on a phone. */
const LAYOUTS: Record<BannerVariant, Layout> = {
  wide: { width: 888, titleSize: 36, descriptionSize: 16, descriptionLines: 2, line: 24 },
  narrow: { width: 400, titleSize: 28, descriptionSize: 14, descriptionLines: 3, line: 22 },
};

/**
 * Repo banner in the website's look: a flat dark background, a green \`$ repo\` prompt line and a
 * \`# description\` comment line. No window chrome. The wide variant is 888 px (GitHub's README column); the narrow one is 400 px with
 * larger relative text for phones.
 */
export function bannerSvg(opts: { title: string; description: string; tokens: Tokens; variant?: BannerVariant }): string {
  const t = opts.tokens;
  const { width: WIDTH, titleSize: TITLE_SIZE, descriptionSize: DESCRIPTION_SIZE, descriptionLines: DESCRIPTION_LINES, line: LINE } =
    LAYOUTS[opts.variant ?? "wide"];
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
