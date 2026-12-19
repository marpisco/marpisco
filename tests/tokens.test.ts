import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { loadTokens, parseTokens } from "../scripts/lib/tokens";

const CSS = `:root {
  --bg: #0b0d0c; --text: #c9d1c9; --heading: #f0f3f0; --muted: #6b736b;
  --subtle: #9aa39a; --accent: #7ee787; --date: #e3b341; --stack: #8fb8ff;
  --danger: #ff7b72; --surface: #161a17; --border: #2f3630;
  --font-mono: 'JetBrains Mono', monospace;
}`;

const SPEC = {
  bg: "#0b0d0c", text: "#c9d1c9", heading: "#f0f3f0", muted: "#6b736b", subtle: "#9aa39a",
  accent: "#7ee787", date: "#e3b341", stack: "#8fb8ff", danger: "#ff7b72", surface: "#161a17", border: "#2f3630",
};

test("parseTokens returns the eleven hex values", () => {
  expect(parseTokens(CSS)).toEqual(SPEC);
});

test("parseTokens throws naming the missing token", () => {
  expect(() => parseTokens(CSS.replace("--danger: #ff7b72;", ""))).toThrow("missing token --danger");
});

test("loadTokens equals the spec colors", () => {
  expect(loadTokens()).toEqual(SPEC);
});

const PACKAGE_TOKENS = "node_modules/@marpisco/design/css/tokens.css";
test.skipIf(!existsSync(PACKAGE_TOKENS))("committed token copy matches the installed design package", () => {
  expect(readFileSync("scripts/lib/design-tokens.css", "utf8")).toBe(readFileSync(PACKAGE_TOKENS, "utf8"));
});
