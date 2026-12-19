import { compactNumber } from "../format";
import type { ProfileData } from "../github";
import { CARD_HALF, cardFrame, contentWidth, frameHeight, textRow } from "../svg";
import type { Tokens } from "../tokens";

const ROW = 36;

export function renderStatsCard(data: ProfileData, tokens: Tokens, minHeight = 0): string {
  const rows: [string, number, string][] = [
    ["public repos", data.publicRepos, tokens.heading],
    ["stars", data.stars, tokens.date],
    ["followers", data.followers, tokens.heading],
    ["contributions this year", data.contributionsThisYear, tokens.heading],
    ["current streak", data.currentStreak, tokens.accent],
    ["longest streak", data.longestStreak, tokens.accent],
  ];
  const right = contentWidth(CARD_HALF);
  const body = rows
    .map(([label, value, fill], i) => {
      const y = i * ROW + 14;
      return `${textRow({ x: 0, y, text: label, fill: tokens.subtle })}\n${textRow({ x: right, y, text: compactNumber(value), fill, anchor: "end" })}`;
    })
    .join("\n");
  return cardFrame({
    title: "gh stats",
    width: CARD_HALF,
    minHeight,
    height: frameHeight((rows.length - 1) * ROW + 22),
    body,
    tokens,
    description: "GitHub stats: repositories, stars, followers, contributions and streaks",
  });
}
