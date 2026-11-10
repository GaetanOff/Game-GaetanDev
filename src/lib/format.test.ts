import { describe, expect, it } from "vitest";
import { formatPercent, formatRelative, formatSignedTokens, formatTokens } from "./format";

describe("formatTokens", () => {
  it("sépare les milliers par une espace insécable", () => {
    expect(formatTokens(0)).toBe("0");
    expect(formatTokens(999)).toBe("999");
    expect(formatTokens(10_000)).toBe("10 000");
    expect(formatTokens(1_234_567)).toBe("1 234 567");
  });
});

describe("formatSignedTokens", () => {
  it("préfixe le signe", () => {
    expect(formatSignedTokens(1_500)).toBe("+1 500");
    expect(formatSignedTokens(-200)).toBe("−200");
    expect(formatSignedTokens(0)).toBe("0");
  });
});

describe("formatPercent", () => {
  it("au format français", () => {
    expect(formatPercent(0.25)).toBe("25 %");
    expect(formatPercent(0.4567)).toBe("45,7 %");
    expect(formatPercent(0)).toBe("0 %");
  });
});

describe("formatRelative", () => {
  const now = new Date("2026-11-10T12:00:00Z");
  it.each([
    ["2026-11-10T11:59:30Z", "à l'instant"],
    ["2026-11-10T11:55:00Z", "il y a 5 minutes"],
    ["2026-11-10T09:00:00Z", "il y a 3 heures"],
    ["2026-11-09T12:00:00Z", "hier"],
    ["2026-08-10T12:00:00Z", "il y a 3 mois"],
  ])("%s → %s", (iso, expected) => {
    expect(formatRelative(iso, now)).toBe(expected);
  });
});
