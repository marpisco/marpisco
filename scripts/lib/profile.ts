/** The GitHub account the cards describe when the renderer does not run inside someone else's repository. */
export const PROFILE_LOGIN = "marpisco";

type Env = Record<string, string | undefined>;

/** The repository owner when GitHub Actions provides it (so a fork renders its own owner), otherwise PROFILE_LOGIN. */
export function profileLogin(env: Env = process.env): string {
  return env["GITHUB_REPOSITORY_OWNER"] || PROFILE_LOGIN;
}
