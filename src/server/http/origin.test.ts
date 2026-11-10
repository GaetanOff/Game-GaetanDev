import { describe, expect, it } from "vitest";
import { isSameOriginRequest } from "./origin";

const APP = "https://game.gaetandev.fr";

function req(method: string, headers: Record<string, string> = {}) {
  return new Request(`${APP}/api/x`, { method, headers });
}

describe("isSameOriginRequest", () => {
  it("laisse passer les lectures", () => {
    expect(isSameOriginRequest(req("GET", { origin: "https://evil.example" }), APP)).toBe(true);
  });

  it("accepte une écriture depuis le site", () => {
    expect(isSameOriginRequest(req("POST", { origin: APP }), APP)).toBe(true);
  });

  it("refuse une écriture depuis un autre site", () => {
    expect(isSameOriginRequest(req("POST", { origin: "https://evil.example" }), APP)).toBe(false);
    expect(isSameOriginRequest(req("POST", { origin: "https://game.gaetandev.fr.evil.example" }), APP)).toBe(false);
    expect(isSameOriginRequest(req("POST", { origin: "null" }), APP)).toBe(false);
  });

  it("sans Origin, se fie à Sec-Fetch-Site", () => {
    expect(isSameOriginRequest(req("POST", { "sec-fetch-site": "same-origin" }), APP)).toBe(true);
    expect(isSameOriginRequest(req("POST", { "sec-fetch-site": "cross-site" }), APP)).toBe(false);
    expect(isSameOriginRequest(req("POST"), APP)).toBe(false);
  });
});
