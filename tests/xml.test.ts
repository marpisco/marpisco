import { expect, test } from "bun:test";
import { assertWellFormedSvg } from "./helpers/xml";

const NS = 'xmlns="http://www.w3.org/2000/svg"';

test("accepts a well formed svg with an escaped ampersand", () => {
  expect(() => assertWellFormedSvg(`<svg ${NS}><text>a &amp; b</text></svg>`)).not.toThrow();
});
test("rejects a bare ampersand in text", () => {
  expect(() => assertWellFormedSvg(`<svg ${NS}><text>a & b</text></svg>`)).toThrow(/&/);
});
test("rejects a bare ampersand in an attribute", () => {
  expect(() => assertWellFormedSvg(`<svg ${NS}><rect fill="a&b"/></svg>`)).toThrow(/&/);
});
test("rejects an unclosed group", () => {
  expect(() => assertWellFormedSvg(`<svg ${NS}><g><text>a</text></svg>`)).toThrow(/unbalanced|unclosed/);
});
test("rejects a missing xmlns", () => {
  expect(() => assertWellFormedSvg(`<svg><text>a</text></svg>`)).toThrow(/xmlns/);
});
test("rejects a less-than inside text", () => {
  expect(() => assertWellFormedSvg(`<svg ${NS}><text>a < b</text></svg>`)).toThrow(/</);
});
