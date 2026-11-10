const tokenFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const percentFormatter = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 });
const relativeFormatter = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });
const dateFormatter = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

/** Intl utilise une espace fine (U+202F), quasi invisible dans certaines polices. */
const normalizeSpaces = (s: string) => s.replace(/ /g, " ");

/** 12345 → « 12 345 ». */
export function formatTokens(value: number): string {
  return normalizeSpaces(tokenFormatter.format(value));
}

/** 1500 → « +1 500 », -200 → « −200 », 0 → « 0 ». */
export function formatSignedTokens(value: number): string {
  if (value > 0) return `+${formatTokens(value)}`;
  if (value < 0) return `−${formatTokens(-value)}`;
  return "0";
}

/** 0.256 → « 25,6 % ». */
export function formatPercent(ratio: number): string {
  return normalizeSpaces(percentFormatter.format(ratio));
}

/** Date longue : « 10 novembre 2026 ». */
export function formatLongDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

/** « il y a 5 minutes », « hier »… */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const diffSec = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 60) return "à l'instant";
  if (abs < 3600) return relativeFormatter.format(Math.round(diffSec / 60), "minute");
  if (abs < 86_400) return relativeFormatter.format(Math.round(diffSec / 3600), "hour");
  if (abs < 30 * 86_400) return relativeFormatter.format(Math.round(diffSec / 86_400), "day");
  if (abs < 365 * 86_400) return relativeFormatter.format(Math.round(diffSec / (30 * 86_400)), "month");
  return relativeFormatter.format(Math.round(diffSec / (365 * 86_400)), "year");
}
