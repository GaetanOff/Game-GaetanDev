import { describe, expect, it } from "vitest";
import { startOfDayIn, startOfNextDayIn } from "./time";

const PARIS = "Europe/Paris";

describe("startOfDayIn (Europe/Paris)", () => {
  it("hiver (UTC+1) : minuit de Paris = 23:00 UTC la veille", () => {
    expect(startOfDayIn(new Date("2026-01-15T10:00:00Z"), PARIS).toISOString()).toBe("2026-01-14T23:00:00.000Z");
  });

  it("été (UTC+2) : minuit de Paris = 22:00 UTC la veille", () => {
    expect(startOfDayIn(new Date("2026-07-15T10:00:00Z"), PARIS).toISOString()).toBe("2026-07-14T22:00:00.000Z");
  });

  it("juste après minuit à Paris, mais encore la veille en UTC", () => {
    // 23:30 UTC le 14 janvier = 00:30 le 15 à Paris
    expect(startOfDayIn(new Date("2026-01-14T23:30:00Z"), PARIS).toISOString()).toBe("2026-01-14T23:00:00.000Z");
  });

  it("jour du passage à l'heure d'été (journée de 23 h)", () => {
    expect(startOfDayIn(new Date("2026-03-29T12:00:00Z"), PARIS).toISOString()).toBe("2026-03-28T23:00:00.000Z");
  });

  it("jour du passage à l'heure d'hiver (journée de 25 h)", () => {
    expect(startOfDayIn(new Date("2026-10-25T12:00:00Z"), PARIS).toISOString()).toBe("2026-10-24T22:00:00.000Z");
  });
});

describe("startOfNextDayIn (Europe/Paris)", () => {
  it("renvoie le prochain minuit local", () => {
    expect(startOfNextDayIn(new Date("2026-01-15T10:00:00Z"), PARIS).toISOString()).toBe("2026-01-15T23:00:00.000Z");
  });

  it("enjambe correctement les changements d'heure", () => {
    expect(startOfNextDayIn(new Date("2026-03-28T12:00:00Z"), PARIS).toISOString()).toBe("2026-03-28T23:00:00.000Z");
    expect(startOfNextDayIn(new Date("2026-03-29T12:00:00Z"), PARIS).toISOString()).toBe("2026-03-29T22:00:00.000Z");
    expect(startOfNextDayIn(new Date("2026-10-25T12:00:00Z"), PARIS).toISOString()).toBe("2026-10-25T23:00:00.000Z");
  });
});
