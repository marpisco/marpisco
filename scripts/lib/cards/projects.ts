import { compactNumber } from "../format";
import type { PinnedRepo } from "../github";
import { CARD_HALF, HALF_HEIGHT, cardFrame, contentWidth, maxChars, safeColor, textRow, truncate } from "../svg";
import type { Tokens } from "../tokens";

const ROW = 37;
const SMALL = 12;
const DOT_INDENT = 16;
const STARS_RESERVED = 8;

export function renderProjectsCard(pinned: readonly PinnedRepo[], tokens: Tokens): string {
  const width = contentWidth(CARD_HALF);
  const body =
    pinned.length === 0
      ? textRow({ x: 0, y: 14, text: "nothing pinned yet", fill: tokens.muted })
      : pinned
          .slice(0, 6)
          .map((repo, i) => {
            const y = i * ROW + 12;
            const stars = `★ ${compactNumber(repo.stars)}`;
            const dot = repo.language === null ? "" : `<circle cx="5" cy="${y + 13}" r="4" fill="${safeColor(repo.languageColor, tokens.subtle)}"/>`;
            const missing = repo.description === null || repo.description.trim() === "";
            return [
              textRow({ x: 0, y, text: truncate(repo.name, maxChars(width) - STARS_RESERVED), fill: tokens.accent }),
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
    height: HALF_HEIGHT,
    body,
    tokens,
    description: "Pinned projects with descriptions and stars",
  });
}
