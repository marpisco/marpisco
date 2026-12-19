import { CARD_FULL, CARD_HALF, cardFrame, contentWidth, frameHeight, maxChars, textRow, truncate, wrapLines } from "../svg";
import type { Tokens } from "../tokens";

export type WhoamiData = { name: string; role: string; bio: string; site: string };
export type WhoamiVariant = "wide" | "compact";

const NAME_SIZE = 22;
const NAME_Y = 22;
const LINE = 22;
const ROLE_LINES = 2;
/** Bio lines allowed: the narrow card wraps more. */
const BIO_LINES: Record<WhoamiVariant, number> = { wide: 2, compact: 4 };

/** `wide` fits the desktop README column; `compact` (400 px) is shown to phones through <picture>. */
export function renderWhoamiCard(data: WhoamiData, tokens: Tokens, variant: WhoamiVariant = "wide"): string {
  const width = variant === "wide" ? CARD_FULL : CARD_HALF;
  const chars = maxChars(contentWidth(width));
  const role = wrapLines(data.role, chars, ROLE_LINES);
  const bio = wrapLines(data.bio, chars, BIO_LINES[variant]);
  const roleY = NAME_Y + 26;
  const bioY = roleY + (role.length - 1) * LINE + 30;
  const siteY = bioY + (bio.length - 1) * LINE + 36;
  const body = [
    textRow({ x: 0, y: NAME_Y, text: truncate(data.name, maxChars(contentWidth(width), NAME_SIZE)), fill: tokens.heading, size: NAME_SIZE, weight: 700 }),
    ...role.map((line, i) => textRow({ x: 0, y: roleY + i * LINE, text: line, fill: tokens.stack })),
    ...bio.map((line, i) => textRow({ x: 0, y: bioY + i * LINE, text: line, fill: tokens.text })),
    textRow({ x: 0, y: siteY, text: truncate(`→ ${data.site}`, chars), fill: tokens.accent }),
  ].join("\n");
  return cardFrame({ title: "whoami", width, height: frameHeight(siteY + 8), body, tokens, description: `${data.name}, ${data.role}` });
}
