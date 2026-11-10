import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./redirect";

describe("safeRedirectPath", () => {
  it.each([
    ["/profil", "/profil"],
    ["/jeux/blackjack?table=1", "/jeux/blackjack?table=1"],
  ])("garde un chemin interne : %s", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "profil",
    "",
    "/\u0000x",
  ])("rejette une redirection externe ou invalide : %s", (input) => {
    expect(safeRedirectPath(input)).toBe("/");
  });

  it("rejette les valeurs non textuelles", () => {
    expect(safeRedirectPath(undefined)).toBe("/");
    expect(safeRedirectPath(["/a"])).toBe("/");
  });
});
