import { computeStreaks, type Day } from "./streaks";

export type PinnedRepo = {
  name: string;
  /** Login of the repo owner; differs from the profile login for projects owned by someone else. */
  owner: string;
  description: string | null;
  stars: number;
  language: string | null;
  languageColor: string | null;
  url: string;
};
export type LanguageTotal = { name: string; color: string | null; repos: number; percent: number };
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
const TOP_LANGUAGES = 6;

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

/** Share of public repos by primary language (repos without a language are not counted). */
export function languagesByRepo(
  repos: readonly { primaryLanguage: { name: string; color: string | null } | null }[],
  top: number,
): LanguageTotal[] {
  const byName = new Map<string, { color: string | null; repos: number }>();
  for (const repo of repos) {
    if (repo.primaryLanguage === null) continue;
    const entry = byName.get(repo.primaryLanguage.name) ?? { color: repo.primaryLanguage.color, repos: 0 };
    entry.repos += 1;
    byName.set(repo.primaryLanguage.name, entry);
  }
  const all = [...byName].map(([name, v]) => ({ name, color: v.color, repos: v.repos }));
  const total = all.reduce((sum, l) => sum + l.repos, 0);
  return all
    .sort((a, b) => b.repos - a.repos || a.name.localeCompare(b.name))
    .slice(0, top)
    .map((l) => ({ ...l, percent: Math.round((l.repos / total) * 10_000) / 100 }));
}

const USER_QUERY = `query($login: String!) { user(login: $login) {
  name bio followers { totalCount } createdAt
  pinnedItems(first: 6, types: REPOSITORY) { nodes { ... on Repository { name owner { login } description stargazerCount url primaryLanguage { name color } } } }
} }`;

const REPOS_QUERY = `query($login: String!, $after: String) { user(login: $login) {
  repositories(first: 100, after: $after, privacy: PUBLIC, isFork: false, ownerAffiliations: OWNER) {
    totalCount
    nodes { stargazerCount primaryLanguage { name color } }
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
        owner: { login: string };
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
      nodes: { stargazerCount: number; primaryLanguage: { name: string; color: string | null } | null }[];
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
    languages: languagesByRepo(repos, TOP_LANGUAGES),
    pinned: user.pinnedItems.nodes.map((n) => ({
      name: n.name,
      owner: n.owner.login,
      description: n.description,
      stars: n.stargazerCount,
      language: n.primaryLanguage?.name ?? null,
      languageColor: n.primaryLanguage?.color ?? null,
      url: n.url,
    })),
  };
}
