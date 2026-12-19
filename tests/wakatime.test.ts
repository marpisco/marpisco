import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fetchWakaTime, WAKATIME_API_URL } from "../scripts/lib/wakatime";

const fixture = readFileSync("fixtures/wakatime.json", "utf8");

test("requests exactly the API url with GET and no Authorization or Origin", async () => {
  let url = "";
  let init: RequestInit | undefined;
  const f = (async (u: string, i: RequestInit) => { url = u; init = i; return new Response(fixture); }) as unknown as typeof fetch;
  await fetchWakaTime(f);
  expect(url).toBe(WAKATIME_API_URL);
  expect(init?.method ?? "GET").toBe("GET");
  const names = Object.keys((init?.headers as Record<string, string> | undefined) ?? {}).map((h) => h.toLowerCase());
  expect(names).not.toContain("authorization");
  expect(names).not.toContain("origin");
});

test("resolves for the fixture", async () => {
  const data = await fetchWakaTime((async () => new Response(fixture)) as unknown as typeof fetch);
  expect(data.lastWeek.totalSeconds).toBe(80280);
  expect(data.allTime.start).toBe("2024-01-18");
});

test("rejects for 503, for {} and for a rejected fetch", async () => {
  await expect(fetchWakaTime((async () => new Response('{"error":"not ready"}', { status: 503 })) as unknown as typeof fetch)).rejects.toThrow(/503/);
  await expect(fetchWakaTime((async () => new Response("{}")) as unknown as typeof fetch)).rejects.toThrow(/shape/);
  await expect(fetchWakaTime((async () => { throw new Error("network"); }) as unknown as typeof fetch)).rejects.toThrow("network");
});

test("rejects a range whose languages are not an array", async () => {
  const bad = JSON.stringify({ updatedAt: "x", lastWeek: { start: "a", end: "b", totalSeconds: 1, languages: "no" }, allTime: { start: "a", end: "b", totalSeconds: 1, languages: [] } });
  await expect(fetchWakaTime((async () => new Response(bad)) as unknown as typeof fetch)).rejects.toThrow(/shape/);
});
