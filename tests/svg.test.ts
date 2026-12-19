import { expect, test } from "bun:test";
import { barRow, cardFrame, escapeXml, maxChars, textRow, truncate } from "../scripts/lib/svg";
import { loadTokens } from "../scripts/lib/tokens";
import { assertWellFormedSvg } from "./helpers/xml";

const tokens = loadTokens();
const frame = (title: string, body = "") =>
  cardFrame({ title, width: 495, height: 200, body, tokens, description: "a card" });

test("escapeXml escapes & < > \" '", () => {
  expect(escapeXml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&apos;");
});

test("truncate", () => {
  expect(truncate("abcdef", 4)).toBe("abc…");
  expect(truncate("😀😀😀", 3)).toBe("😀😀😀");
  expect(truncate("😀😀😀😀", 3)).toBe("😀😀…");
  expect(truncate("", 3)).toBe("");
  expect(truncate("abc", 0)).toBe("");
});

test("maxChars follows the 0.6 em character width", () => {
  expect(maxChars(300, 10)).toBe(50);
});

const plain = (svg: string) => svg.replace(/<[^>]+>/g, "");

test("cardFrame is a well formed svg with a flat bg, an accent prompt and the title", () => {
  const svg = frame("whoami");
  assertWellFormedSvg(svg);
  expect(svg).toContain('width="495"');
  expect(svg).toContain('viewBox="0 0 495 200"');
  expect(svg).toContain(tokens.bg);
  expect(svg).toContain(tokens.accent);
  expect(plain(svg)).toContain("$ whoami");
  expect(svg).toContain("<title");
  expect(svg).toContain("<desc");
});

test("cardFrame has no window chrome: no dots, no title bar line, no border, no rounded frame", () => {
  const svg = frame("whoami");
  expect(svg).not.toContain("<circle");
  expect(svg).not.toContain("<path");
  expect(svg).not.toContain("stroke");
  expect(svg).not.toContain("rx=");
  expect(svg).not.toContain(tokens.surface);
  expect(svg.match(/<rect/g)).toHaveLength(1);
});

test("cardFrame escapes the title and has no timestamp", () => {
  const svg = frame("<&>");
  assertWellFormedSvg(svg);
  expect(plain(svg)).toContain("$ &lt;&amp;&gt;");
  expect(svg).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
});

test("textRow escapes text and honors anchor", () => {
  const out = textRow({ x: 10, y: 20, text: "a & b", fill: "#fff", anchor: "end" });
  expect(out).toContain("a &amp; b");
  expect(out).toContain('text-anchor="end"');
});

test("barRow: 0 percent draws only the track, 100 fills, 250 clamps", () => {
  const zero = barRow({ x: 0, y: 0, width: 100, percent: 0, fill: "#111111", track: "#222222" });
  expect(zero).toContain("#222222");
  expect(zero).not.toContain("#111111");
  const full = barRow({ x: 0, y: 0, width: 100, percent: 100, fill: "#111111", track: "#222222" });
  expect(full).toContain('width="100" height');
  const over = barRow({ x: 0, y: 0, width: 100, percent: 250, fill: "#111111", track: "#222222" });
  expect(over).toBe(full);
  const nan = barRow({ x: 0, y: 0, width: 100, percent: Number.NaN, fill: "#111111", track: "#222222" });
  expect(nan).toBe(zero);
});

import { safeColor, wrapLines } from "../scripts/lib/svg";

test("wrapLines wraps on words, limits the lines and ends the last with an ellipsis", () => {
  expect(wrapLines("aaa bbb ccc", 7, 2)).toEqual(["aaa bbb", "ccc"]);
  expect(wrapLines("aaa bbb ccc ddd", 7, 2)).toEqual(["aaa bbb", "ccc ddd"]);
  expect(wrapLines("aaa bbb ccc ddd eee", 7, 2)).toEqual(["aaa bbb", "ccc dd…"]);
  expect(wrapLines("", 7, 2)).toEqual([]);
  expect(wrapLines("abcdefghijkl", 5, 2)).toEqual(["abcdefghijkl".slice(0, 4) + "…"]);
});

test("safeColor accepts hex colors and falls back otherwise", () => {
  expect(safeColor("#3178c6", "#999999")).toBe("#3178c6");
  expect(safeColor(null, "#999999")).toBe("#999999");
  expect(safeColor('red" onload="x', "#999999")).toBe("#999999");
});
