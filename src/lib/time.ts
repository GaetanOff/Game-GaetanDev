/**
 * Calculs de dates dans un fuseau donné (gère les changements d'heure),
 * sans dépendance externe : uniquement l'API Intl.
 */

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

function partsIn(date: Date, timeZone: string): Parts {
  const out: Record<string, number> = {};
  for (const p of formatter(timeZone).formatToParts(date)) {
    if (p.type !== "literal") out[p.type] = Number(p.value);
  }
  return out as Parts;
}

/** Décalage (ms) entre l'heure locale du fuseau et UTC à cet instant. */
function offsetMs(date: Date, timeZone: string): number {
  const p = partsIn(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Instant (UTC) du minuit local du jour contenant `date` dans `timeZone`. */
export function startOfDayIn(date: Date, timeZone: string): Date {
  const p = partsIn(date, timeZone);
  const midnightAsUtc = Date.UTC(p.year, p.month - 1, p.day);
  let t = midnightAsUtc - offsetMs(new Date(midnightAsUtc), timeZone);
  // Corrige si le décalage change entre minuit UTC et minuit local (jour de changement d'heure).
  const corrected = midnightAsUtc - offsetMs(new Date(t), timeZone);
  if (corrected !== t) t = corrected;
  return new Date(t);
}

/** Instant (UTC) du prochain minuit local après `date`. */
export function startOfNextDayIn(date: Date, timeZone: string): Date {
  const start = startOfDayIn(date, timeZone);
  // +36 h tombe forcément dans le jour suivant, même avec un jour de 23 ou 25 h.
  return startOfDayIn(new Date(start.getTime() + 36 * 3_600_000), timeZone);
}
