import { readFileSync } from "node:fs";

export const TOKEN_NAMES = [
  "bg", "text", "heading", "muted", "subtle", "accent", "date", "stack", "danger", "surface", "border",
] as const;
export type Tokens = Record<(typeof TOKEN_NAMES)[number], string>;

const TOKENS_FILE = new URL("./design-tokens.css", import.meta.url);

export function parseTokens(css: string): Tokens {
  const root = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  const tokens = {} as Record<string, string>;
  for (const name of TOKEN_NAMES) {
    const value = new RegExp(`--${name}\\s*:\\s*(#[0-9a-fA-F]{3,8})\\s*;`).exec(root)?.[1];
    if (value === undefined) throw new Error(`missing token --${name}`);
    tokens[name] = value.toLowerCase();
  }
  return tokens as Tokens;
}

/**
 * Reads the committed copy of @marpisco/design css/tokens.css. The copy exists because the design
 * package is private until the repos go public, so the daily Action cannot install it. A test keeps
 * the copy equal to node_modules/@marpisco/design/css/tokens.css when the package is installed.
 */
export function loadTokens(): Tokens {
  return parseTokens(readFileSync(TOKENS_FILE, "utf8"));
}
