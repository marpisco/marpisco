import { PROFILE_LOGIN } from "../profile";
import { compactNumber } from "../format";
import type { PinnedRepo } from "../github";
import { CARD_HALF, cardFrame, contentWidth, frameHeight, maxChars, safeColor, textRow, truncate } from "../svg";
import type { Tokens } from "../tokens";

const ROW = 37;
const SMALL = 13;
const DOT_INDENT = 16;
const STARS_RESERVED = 8;

/** Darker green for projects owned by someone else (about 8:1 on the card background, passes AA). */
export const EXTERNAL_COLOR = "#3fb950";
const MAX_ROWS = 6;

export function renderProjectsCard(pinned: readonly PinnedRepo[], tokens: Tokens, profileLogin: string = PROFILE_LOGIN, minHeight = 0): string {
  const width = contentWidth(CARD_HALF);
  const shown = pinned.slice(0, MAX_ROWS);
  const body =
    shown.length === 0
      ? textRow({ x: 0, y: 14, text: "nothing pinned yet", fill: tokens.muted })
      : shown
          .map((repo, i) => {
            const y = i * ROW + 12;
            const external = repo.owner.toLowerCase() !== profileLogin.toLowerCase();
            const name = external ? `${repo.owner}/${repo.name}` : repo.name;
            const stars = `★ ${compactNumber(repo.stars)}`;
            const dot = repo.language === null ? "" : `<circle cx="5" cy="${y + 13}" r="4" fill="${safeColor(repo.languageColor, tokens.subtle)}"/>`;
            const missing = repo.description === null || repo.description.trim() === "";
            return [
              textRow({ x: 0, y, text: truncate(name, maxChars(width) - STARS_RESERVED), fill: external ? EXTERNAL_COLOR : tokens.accent }),
              textRow({ x: width, y, text: stars, fill: tokens.date, anchor: "end" }),
              dot,
              textRow({
                x: DOT_INDENT,
                y: y + 17,
                text: truncate(missing ? "no description" : (repo.description ?? ""), maxChars(width - DOT_INDENT, SMALL)),
                fill: missing ? tokens.muted : tokens.subtle,
                size: SMALL,
              }),
            ]
              .filter((part) => part !== "")
              .join("\n");
          })
          .join("\n");
  return cardFrame({
    title: "ls projects/",
    width: CARD_HALF,
    minHeight,
    height: frameHeight(shown.length === 0 ? 20 : (shown.length - 1) * ROW + 12 + 17 + 6),
    body,
    tokens,
    description: "Pinned projects with descriptions and stars",
  });
}
