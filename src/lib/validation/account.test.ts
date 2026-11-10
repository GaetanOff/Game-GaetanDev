import { describe, expect, it } from "vitest";
import { isUsernameValid, passwordSchema, signUpSchema, usernameSchema } from "./account";
import { profileSchema } from "./profile";

describe("pseudo", () => {
  it.each(["Ace_21", "bob", "J0ueur_Pro", "a".repeat(20)])("accepte %s", (value) => {
    expect(usernameSchema.safeParse(value).success).toBe(true);
    expect(isUsernameValid(value)).toBe(true);
  });

  it.each([
    ["trop court", "ab"],
    ["trop long", "a".repeat(21)],
    ["espace", "bob bob"],
    ["accent", "élodie"],
    ["caractère spécial", "bob<script>"],
    ["réservé", "Admin"],
    ["réservé (casse)", "CROUPIER"],
  ])("refuse : %s", (_label, value) => {
    expect(usernameSchema.safeParse(value).success).toBe(false);
    expect(isUsernameValid(value)).toBe(false);
  });
});

describe("mot de passe", () => {
  it("exige 8 caractères, une lettre et un chiffre", () => {
    expect(passwordSchema.safeParse("abc12345").success).toBe(true);
    expect(passwordSchema.safeParse("abc123").success).toBe(false);
    expect(passwordSchema.safeParse("abcdefgh").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
    expect(passwordSchema.safeParse("a1".repeat(65)).success).toBe(false);
  });
});

describe("inscription", () => {
  const valid = { username: "Ace_21", email: " Ace@Example.com ", password: "abc12345", confirmPassword: "abc12345" };

  it("normalise l'email", () => {
    const r = signUpSchema.safeParse(valid);
    expect(r.success && r.data.email).toBe("ace@example.com");
  });

  it("refuse une confirmation différente", () => {
    const r = signUpSchema.safeParse({ ...valid, confirmPassword: "autre1234" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });
});

describe("profil", () => {
  it("n'accepte que les avatars de la galerie", () => {
    expect(profileSchema.safeParse({ username: "bob", avatar: "crown" }).success).toBe(true);
    expect(profileSchema.safeParse({ username: "bob", avatar: "https://evil.example/x.png" }).success).toBe(false);
  });
});
