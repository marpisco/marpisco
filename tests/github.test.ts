import { expect, test } from "bun:test";
import { fetchProfile, graphql, languageTotals } from "../scripts/lib/github";

type Call = { query: string; variables: Record<string, unknown>; auth: string | null };

function calendar(from: string, to: string, activeDates: string[]) {
  const t0 = Date.parse(`${from}T00:00:00Z`);
  const t1 = Date.parse(`${to}T00:00:00Z`);
  const contributionDays = [];
  for (let t = t0; t <= t1; t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    contributionDays.push({ date, contributionCount: activeDates.includes(date) ? 2 : 0 });
  }
  return { totalContributions: activeDates.filter((d) => d >= from && d <= to).length * 2, weeks: [{ contributionDays }] };
}

function fakeGithub(opts: { active?: string[]; pages?: number; user?: object } = {}) {
  const calls: Call[] = [];
  const pages = opts.pages ?? 1;
  const fetchImpl = (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { query: string; variables: Record<string, unknown> };
    const headers = init.headers as Record<string, string>;
    calls.push({ query: body.query, variables: body.variables, auth: headers["Authorization"] ?? null });
    let data: unknown;
    if (body.query.includes("pinnedItems")) {
      data = {
        user: {
          name: "Marco", bio: "bio", createdAt: "2024-03-05T10:00:00Z", followers: { totalCount: 7 },
          pinnedItems: { nodes: [
            { name: "full", description: "d", stargazerCount: 3, url: "u1", primaryLanguage: { name: "C#", color: "#178600" } },
            { name: "bare", description: null, stargazerCount: 0, url: "u2", primaryLanguage: null },
          ] },
        },
      };
    } else if (body.query.includes("repositories")) {
      const after = body.variables["after"] as string | null | undefined;
      const page = after ? Number(after) : 1;
      data = {
        user: { repositories: {
          totalCount: 5,
          nodes: [{ stargazerCount: 10, languages: { edges: [{ size: 100, node: { name: "TypeScript", color: "#3178c6" } }] } }],
          pageInfo: { hasNextPage: page < pages, endCursor: String(page + 1) },
        } },
      };
    } else {
      data = { user: { contributionsCollection: { contributionCalendar: calendar(String(body.variables["from"]).slice(0, 10), String(body.variables["to"]).slice(0, 10), opts.active ?? []) } } };
    }
    return new Response(JSON.stringify({ data }), { status: 200 });
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

const NOW = new Date("2026-12-19T12:00:00Z");

test("graphql sends the bearer token and throws on errors without leaking it", async () => {
  let seen: RequestInit | undefined;
  const ok = (async (_u: string, init: RequestInit) => { seen = init; return new Response(JSON.stringify({ data: { a: 1 } })); }) as unknown as typeof fetch;
  expect(await graphql<{ a: number }>("query{a}", {}, "SECRET-TOKEN", ok)).toEqual({ a: 1 });
  expect((seen?.headers as Record<string, string>)["Authorization"]).toBe("Bearer SECRET-TOKEN");
  const bad = (async () => new Response(JSON.stringify({ errors: [{ message: "boom SECRET-TOKEN" }] }))) as unknown as typeof fetch;
  const err = await graphql("query{a}", {}, "SECRET-TOKEN", bad).catch((e: Error) => e);
  expect(err).toBeInstanceOf(Error);
  expect((err as Error).message).toContain("boom");
  expect((err as Error).message).not.toContain("SECRET-TOKEN");
  const status = (async () => new Response("nope", { status: 401 })) as unknown as typeof fetch;
  const err2 = await graphql("q", {}, "SECRET-TOKEN", status).catch((e: Error) => e);
  expect((err2 as Error).message).toContain("401");
  expect((err2 as Error).message).not.toContain("SECRET-TOKEN");
});

test("languageTotals sums by name, sorts, keeps the top N and computes percent against all bytes", () => {
  const repos = [
    { languages: [{ name: "TypeScript", color: "#3178c6", size: 400 }, { name: "C#", color: "#178600", size: 300 }] },
    { languages: [{ name: "TypeScript", color: "#3178c6", size: 200 }, { name: "Shell", color: null, size: 100 }] },
  ];
  const top = languageTotals(repos, 2);
  expect(top.map((l) => [l.name, l.bytes, l.percent])).toEqual([["TypeScript", 600, 60], ["C#", 300, 30]]);
});

test("languageTotals with no repos is empty and a null color stays null", () => {
  expect(languageTotals([], 6)).toEqual([]);
  expect(languageTotals([{ languages: [{ name: "Makefile", color: null, size: 5 }] }], 6)[0]?.color).toBeNull();
});

test("fetchProfile pages repositories until hasNextPage is false", async () => {
  const { fetchImpl, calls } = fakeGithub({ pages: 2 });
  const profile = await fetchProfile("marpisco", "tok", fetchImpl, NOW);
  expect(calls.filter((c) => c.query.includes("repositories")).length).toBe(2);
  expect(profile.stars).toBe(20);
  expect(profile.publicRepos).toBe(5);
  expect(profile.languages[0]).toMatchObject({ name: "TypeScript", bytes: 200, percent: 100 });
});

test("fetchProfile queries one contributionsCollection per year from account creation", async () => {
  const { fetchImpl, calls } = fakeGithub();
  await fetchProfile("marpisco", "tok", fetchImpl, NOW);
  const froms = calls.filter((c) => c.query.includes("contributionsCollection")).map((c) => String(c.variables["from"]).slice(0, 10));
  expect(froms).toEqual(["2024-01-01", "2025-01-01", "2026-01-01"]);
});

test("fetchProfile passes all days to computeStreaks with today = now's UTC date", async () => {
  const active = ["2025-12-31", "2026-01-01", "2026-12-17", "2026-12-18"];
  const { fetchImpl } = fakeGithub({ active });
  const profile = await fetchProfile("marpisco", "tok", fetchImpl, NOW);
  expect(profile.currentStreak).toBe(2);
  expect(profile.longestStreak).toBe(2);
  expect(profile.contributionsThisYear).toBe(6);
});

test("pinned item with null description and null primaryLanguage maps to null fields", async () => {
  const { fetchImpl } = fakeGithub();
  const profile = await fetchProfile("marpisco", "tok", fetchImpl, NOW);
  expect(profile.pinned[1]).toEqual({ name: "bare", description: null, stars: 0, language: null, languageColor: null, url: "u2" });
  expect(profile.followers).toBe(7);
  expect(profile.name).toBe("Marco");
});
