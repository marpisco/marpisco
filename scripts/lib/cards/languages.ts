import type { LanguageTotal } from "../github";
import { CARD_HALF, FONT_SIZE, barRow, cardFrame, contentWidth, frameHeight, maxChars, safeColor, textRow, truncate } from "../svg";
import type { Tokens } from "../tokens";

const ROW = 36;
const MAX_ROWS = 6;
const EMPTY_BOTTOM = 20;
const CAPTION_GAP = 26;
const CAPTION_SIZE = 13;

export function renderLanguagesCard(languages: readonly LanguageTotal[], tokens: Tokens, minHeight = 0): string {
  const width = contentWidth(CARD_HALF);
  const shown = languages.slice(0, MAX_ROWS);
  const body =
    shown.length === 0
      ? textRow({ x: 0, y: 14, text: "no data yet", fill: tokens.muted })
      : shown
          .map((lang, i) => {
            const y = i * ROW + 14;
            const percent = `${lang.percent.toFixed(1)}%`;
            const name = truncate(lang.name, maxChars(width, FONT_SIZE) - percent.length - 1);
            return [
              textRow({ x: 0, y, text: name, fill: tokens.text }),
              textRow({ x: width, y, text: percent, fill: tokens.subtle, anchor: "end" }),
              barRow({ x: 0, y: y + 8, width, percent: lang.percent, fill: safeColor(lang.color, tokens.subtle), track: tokens.border }),
            ].join("\n");
          })
          .join("\n");
  const rowsBottom = (shown.length - 1) * ROW + 30;
  const captionY = rowsBottom + CAPTION_GAP;
  const caption = textRow({ x: 0, y: captionY, text: "by public repos", fill: tokens.muted, size: CAPTION_SIZE });
  return cardFrame({
    title: "languages",
    width: CARD_HALF,
    minHeight,
    height: frameHeight(shown.length === 0 ? EMPTY_BOTTOM : captionY + 6),
    body: shown.length === 0 ? body : `${body}\n${caption}`,
    tokens,
    description: "Top languages by number of public repositories",
  });
}
