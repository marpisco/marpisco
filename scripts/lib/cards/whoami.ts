import { BAR_HEIGHT, CARD_FULL, PAD, cardFrame, contentWidth, maxChars, textRow, truncate, wrapLines } from "../svg";
import type { Tokens } from "../tokens";

export type WhoamiData = { name: string; role: string; bio: string; site: string };

const BIO_LINES = 2;
const NAME_SIZE = 22;

export function renderWhoamiCard(data: WhoamiData, tokens: Tokens): string {
  const width = CARD_FULL;
  const chars = maxChars(contentWidth(width));
  const bio = wrapLines(data.bio, chars, BIO_LINES);
  const bioRows = bio.map((line, i) => textRow({ x: 0, y: 78 + i * 22, text: line, fill: tokens.text }));
  const siteY = 78 + bio.length * 22 + 14;
  const body = [
    textRow({ x: 0, y: 22, text: truncate(data.name, maxChars(contentWidth(width), NAME_SIZE)), fill: tokens.heading, size: NAME_SIZE, weight: 700 }),
    textRow({ x: 0, y: 48, text: truncate(data.role, chars), fill: tokens.stack }),
    ...bioRows,
    textRow({ x: 0, y: siteY, text: truncate(`→ ${data.site}`, chars), fill: tokens.accent }),
  ].join("\n");
  const height = BAR_HEIGHT + PAD + siteY + PAD;
  return cardFrame({ title: "whoami", width, height, body, tokens, description: `${data.name}, ${data.role}` });
}
