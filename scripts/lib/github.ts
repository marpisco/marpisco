import { computeStreaks, type Day } from "./streaks";

export type PinnedRepo = {
  name: string;
  description: string | null;
  stars: number;
  language: string | null;
  languageColor: string | null;
  url: string;
};
export type LanguageTotal = { name: string; color: string | null; bytes: number; percent: number };
export type ProfileData = {
  login: string;
  name: string | null;
  bio: string | null;
  publicRepos: number;
  stars: number;
  followers: number;
  contributionsThisYear: number;
  currentStreak: number;
  longestStreak: number;
  languages: LanguageTotal[];
  pinned: PinnedRepo[];
};

const GRAPHQL_URL = "https://api.github.com/graphql";
const TOP_LANGUAGES = 8;

export async function graphql<T>(
  query: string,
  variables: Record<string, unknown>,
  token: string,
  fetchImpl: typeof fetch,
): Promise<T> {
  const response = await fetchImpl(GRAPHQL_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "marpisco-profile-cards" },
    body: JSON.stringify({ query, variables }),
  });
  if (response.status !== 200) throw new Error(`GitHub GraphQL answered ${response.status}`);
  const body = (await response.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length) {
    const message = body.errors.map((e) => e.message).join("; ").replaceAll(token, "***");
    throw new Error(`GitHub GraphQL error: ${message}`);
  }
  if (body.data === undefined) throw new Error("GitHub GraphQL answered without data");
  return body.data;
}

export function languageTotals(
  repos: readonly { languages: readonly { name: string; color: string | null; size: number }[] }[],
  top: number,
): LanguageTotal[] {
  const byName = new Map<string, { color: string | null; bytes: number }>();
  for (const repo of repos) {
    for (const lang of repo.languages) {
      const entry = byName.get(lang.name) ?? { color: lang.color, bytes: 0 };
      entry.bytes += lang.size;
      byName.set(lang.name, entry);
    }
  }
  const all = [...byName].map(([name, v]) => ({ name, color: v.color, bytes: v.bytes }));
  const total = all.reduce((sum, l) => sum + l.bytes, 0);
  return all
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name))
    .slice(0, top)
    .map((l) => ({ ...l, percent: Math.round((l.bytes / total) * 10_000) / 100 }));
}

const USER_QUERY = `query($login: String!) { user(login: $login) {
  name bio followers { totalCount } createdAt
  pinnedItems(first: 6, types: REPOSITORY) { nodes { ... on Repository { name description stargazerCount url primaryLanguage { name color } } } }
} }`;

const REPOS_QUERY = `query($login: String!, $after: String) { user(login: $login) {
  repositories(first: 100, after: $after, privacy: PUBLIC, isFork: false, ownerAffiliations: OWNER) {
    totalCount
    nodes { stargazerCount languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } } }
    pageInfo { hasNextPage endCursor }
  }
} }`;

const CONTRIBUTIONS_QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) { user(login: $login) {
  contributionsCollection(from: $from, to: $to) {
    contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
  }
} }`;

type UserResponse = {
  user: {
    name: string | null;
    bio: string | null;
    createdAt: string;
    followers: { totalCount: number };
    pinnedItems: {
      nodes: {
        name: string;
        description: string | null;
        stargazerCount: number;
        url: string;
        primaryLanguage: { name: string; color: string | null } | null;
      }[];
    };
  };
};
type ReposResponse = {
  user: {
    repositories: {
      totalCount: number;
      nodes: { stargazerCount: number; languages: { edges: { size: number; node: { name: string; color: string | null } }[] } }[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    };
  };
};
type ContributionsResponse = {
  user: {
    contributionsCollection: {
      contributionCalendar: {
        totalContributions: number;
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
      };
    };
  };
};

export async function fetchProfile(login: string, token: string, fetchImpl: typeof fetch, now: Date): Promise<ProfileData> {
  const { user } = await graphql<UserResponse>(USER_QUERY, { login }, token, fetchImpl);

  const repos: ReposResponse["user"]["repositories"]["nodes"] = [];
  let publicRepos = 0;
  let after: string | null = null;
  for (;;) {
    const page: ReposResponse = await graphql<ReposResponse>(REPOS_QUERY, { login, after }, token, fetchImpl);
    const { repositories } = page.user;
    publicRepos = repositories.totalCount;
    repos.push(...repositories.nodes);
    if (!repositories.pageInfo.hasNextPage || repositories.pageInfo.endCursor === null) break;
    after = repositories.pageInfo.endCursor;
  }

  const days: Day[] = [];
  let contributionsThisYear = 0;
  const lastYear = now.getUTCFullYear();
  for (let year = new Date(user.createdAt).getUTCFullYear(); year <= lastYear; year++) {
    const data = await graphql<ContributionsResponse>(
      CONTRIBUTIONS_QUERY,
      { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
      token,
      fetchImpl,
    );
    const calendar = data.user.contributionsCollection.contributionCalendar;
    for (const week of calendar.weeks) {
      for (const day of week.contributionDays) days.push({ date: day.date, count: day.contributionCount });
    }
    if (year === lastYear) contributionsThisYear = calendar.totalContributions;
  }

  const streaks = computeStreaks(days, now.toISOString().slice(0, 10));
  return {
    login,
    name: user.name,
    bio: user.bio,
    publicRepos,
    stars: repos.reduce((sum, r) => sum + r.stargazerCount, 0),
    followers: user.followers.totalCount,
    contributionsThisYear,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    languages: languageTotals(
      repos.map((r) => ({ languages: r.languages.edges.map((e) => ({ name: e.node.name, color: e.node.color, size: e.size })) })),
      TOP_LANGUAGES,
    ),
    pinned: user.pinnedItems.nodes.map((n) => ({
      name: n.name,
      description: n.description,
      stars: n.stargazerCount,
      language: n.primaryLanguage?.name ?? null,
      languageColor: n.primaryLanguage?.color ?? null,
      url: n.url,
    })),
  };
}
