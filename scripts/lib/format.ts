function compactUnit(n: number, divisor: number, suffix: string): string {
  const value = Math.round((n / divisor) * 10) / 10;
  return `${Number.isInteger(value) ? value : value.toFixed(1)}${suffix}`;
}

export function compactNumber(n: number): string {
  if (n >= 1_000_000) return compactUnit(n, 1_000_000, "M");
  if (n >= 1_000) return compactUnit(n, 1_000, "k");
  return String(Math.round(n));
}

/** "22h 18m", "40m", "0m" (same rule as the website). */
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
