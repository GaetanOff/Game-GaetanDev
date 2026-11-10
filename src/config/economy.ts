/** Paramètres de l'économie virtuelle de la plateforme. */
export const ECONOMY = {
  /** Jetons offerts à l'inscription. */
  signupBonus: 10_000,
  /** Jetons offerts une fois par jour calendaire. */
  dailyBonus: 1_000,
  /** Fuseau qui définit « un jour » pour le bonus quotidien. */
  timeZone: "Europe/Paris",
} as const;
