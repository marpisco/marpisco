export type LanguageShare = { name: string; seconds: number; percent: number };
export type RangeStats = { start: string; end: string; totalSeconds: number; languages: LanguageShare[] };
export type WakaTimeData = { updatedAt: string; lastWeek: RangeStats; allTime: RangeStats };

/** Default source of the WakaTime card: the stats Worker of the profile owner. Forks override it with WAKATIME_API_URL. */
export const WAKATIME_API_URL = "https://api.marcopisco.com/wakatime";

/** The stats API URL: the WAKATIME_API_URL environment variable when set and not empty, otherwise the default. */
export function wakatimeApiUrl(env: Record<string, string | undefined> = process.env): string {
  return env["WAKATIME_API_URL"] || WAKATIME_API_URL;
}

function isLanguage(v: unknown): v is LanguageShare {
  const l = v as Record<string, unknown> | null;
  return typeof l?.["name"] === "string" && typeof l["seconds"] === "number" && typeof l["percent"] === "number";
}

function isRange(v: unknown): v is RangeStats {
  const r = v as Record<string, unknown> | null;
  return (
    typeof r?.["start"] === "string" &&
    typeof r["end"] === "string" &&
    typeof r["totalSeconds"] === "number" &&
    Array.isArray(r["languages"]) &&
    r["languages"].every(isLanguage)
  );
}

export function isWakaTimeData(v: unknown): v is WakaTimeData {
  const d = v as Record<string, unknown> | null;
  return typeof d?.["updatedAt"] === "string" && isRange(d["lastWeek"]) && isRange(d["allTime"]);
}

/** Plain GET: no Origin, no auth. Throws on non-200 (including 503 "not ready") or a wrong shape. */
export async function fetchWakaTime(fetchImpl: typeof fetch, url: string = wakatimeApiUrl()): Promise<WakaTimeData> {
  const response = await fetchImpl(url, { method: "GET" });
  if (response.status !== 200) throw new Error(`stats API answered ${response.status}`);
  const body: unknown = await response.json();
  if (!isWakaTimeData(body)) throw new Error("stats API answered with an unexpected shape");
  return body;
}
