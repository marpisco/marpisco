import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderAll } from "../scripts/render";
import type { ProfileData } from "../scripts/lib/github";
import { PROFILE_LOGIN, profileLogin } from "../scripts/lib/profile";
import { loadTokens } from "../scripts/lib/tokens";
import { fetchWakaTime, WAKATIME_API_URL, wakatimeApiUrl, type WakaTimeData } from "../scripts/lib/wakatime";

const profile = JSON.parse(readFileSync("fixtures/github.json", "utf8")) as ProfileData;
const waka = JSON.parse(readFileSync("fixtures/wakatime.json", "utf8")) as WakaTimeData;

test("the login is the repository owner when GitHub Actions provides it", () => {
  expect(profileLogin({ GITHUB_REPOSITORY_OWNER: "someone-else" })).toBe("someone-else");
});

test("the login falls back to PROFILE_LOGIN when the owner is unset or empty", () => {
  expect(profileLogin({})).toBe(PROFILE_LOGIN);
  expect(profileLogin({ GITHUB_REPOSITORY_OWNER: "" })).toBe(PROFILE_LOGIN);
  expect(PROFILE_LOGIN).toBe("marpisco");
});

test("the WakaTime source is WAKATIME_API_URL when set, otherwise the default", () => {
  expect(wakatimeApiUrl({ WAKATIME_API_URL: "https://stats.example.org/wakatime" })).toBe("https://stats.example.org/wakatime");
  expect(wakatimeApiUrl({})).toBe(WAKATIME_API_URL);
  expect(wakatimeApiUrl({ WAKATIME_API_URL: "" })).toBe(WAKATIME_API_URL);
});

test("fetchWakaTime requests the URL it is given", async () => {
  let requested = "";
  const f = (async (u: string) => { requested = u; return new Response(JSON.stringify(waka)); }) as unknown as typeof fetch;
  await fetchWakaTime(f, "https://stats.example.org/wakatime");
  expect(requested).toBe("https://stats.example.org/wakatime");
});

test("the login passed to renderAll decides which pinned repositories count as the owner's own", async () => {
  const deps = { profile: async () => profile, wakatime: async () => waka, tokens: loadTokens() };
  const own = (await renderAll({ ...deps, login: "marpisco" })).files["profile-wide.svg"]!;
  const fork = (await renderAll({ ...deps, login: "someone-else" })).files["profile-wide.svg"]!;
  expect(fork).not.toBe(own);
});
