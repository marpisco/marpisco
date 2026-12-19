import { formatDuration } from "../format";
import { CARD_HALF, FONT_SIZE, barRow, cardFrame, contentWidth, frameHeight, maxChars, textRow, truncate } from "../svg";
import type { Tokens } from "../tokens";
import type { WakaTimeData } from "../wakatime";

const ROW = 32;
const TOP_LANGUAGES = 5;

/** `null` renders the "no data yet" state (the stats API is down or not ready). */
export function renderWakaTimeCard(data: WakaTimeData | null, tokens: Tokens, minHeight = 0): string {
  const width = contentWidth(CARD_HALF);
  const frame = (body: string, bottom: number, description: string) =>
    cardFrame({ title: "wakatime", width: CARD_HALF, height: frameHeight(bottom), minHeight, body, tokens, description });
  if (data === null) {
    return frame(textRow({ x: 0, y: 14, text: "no data yet", fill: tokens.muted }), 20, "WakaTime coding time: no data yet");
  }
  const rows: string[] = [
    textRow({ x: 0, y: 14, text: "last 7 days", fill: tokens.subtle }),
    textRow({ x: width, y: 14, text: formatDuration(data.lastWeek.totalSeconds), fill: tokens.accent, anchor: "end" }),
  ];
  data.lastWeek.languages.slice(0, TOP_LANGUAGES).forEach((lang, i) => {
    const y = (i + 1) * ROW + 14;
    const percent = `${lang.percent.toFixed(1)}%`;
    rows.push(
      textRow({ x: 0, y, text: truncate(lang.name, maxChars(width, FONT_SIZE) - percent.length - 1), fill: tokens.text }),
      textRow({ x: width, y, text: percent, fill: tokens.subtle, anchor: "end" }),
      barRow({ x: 0, y: y + 8, width, percent: lang.percent, fill: tokens.accent, track: tokens.border }),
    );
  });
  const shown = Math.min(TOP_LANGUAGES, data.lastWeek.languages.length);
  const totalY = (shown + 1) * ROW + 14 + 8;
  rows.push(
    textRow({ x: 0, y: totalY, text: truncate(`all time, since ${data.allTime.start}`, maxChars(width - 100)), fill: tokens.subtle }),
    textRow({ x: width, y: totalY, text: formatDuration(data.allTime.totalSeconds), fill: tokens.date, anchor: "end" }),
  );
  return frame(rows.join("\n"), totalY + 8, "WakaTime coding time: last 7 days by language and all-time total");
}
