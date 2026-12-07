import { describe, it, expect, vi } from "vitest";
import { validUsername, validRedirect } from "../src/model";
import { createPixelID } from "../sdk";
vi.mock("oidc-client-ts", () => ({
  UserManager: class {
    constructor(public settings: any) {}
  },
  WebStorageStateStore: class {},
}));
vi.stubGlobal("sessionStorage", {});
describe("redirect and username validation", () => {
  it.each(["https://app.example/callback", "http://localhost:5173/callback"])(
    "allows exact secure URLs: %s",
    (u) => expect(validRedirect(u)).toBe(true),
  );
  it.each([
    "javascript:alert(1)",
    "https://*.example/callback",
    "https://app.example/*",
    "https://app.example/callback#token",
    "https://user:pass@app.example/callback",
    "http://evil.example/callback",
    "https://app.example/?redirect=evil",
  ])("rejects unsafe URL %s", (u) => expect(validRedirect(u)).toBe(false));
  it.each(["alice", "william_73"])("allows username %s", (u) =>
    expect(validUsername(u)).toBe(true),
  );
  it.each(["admin", "support", "aa", "Alice", "<script>", "a".repeat(25)])(
    "rejects username %s",
    (u) => expect(validUsername(u)).toBe(false),
  );
  it("rejects SDK redirect allowlist bypasses", () => {
    expect(() =>
      createPixelID({
        issuer: "https://id.example/auth/v1",
        clientId: "client",
        redirectUri: "https://evil.example/callback",
        logoutUri: "https://app.example/",
        allowedRedirects: [
          "https://app.example/callback",
          "https://app.example/",
        ],
      }),
    ).toThrow(/explicitly allowed/);
  });
  it("rejects cross-origin logout", () => {
    expect(() =>
      createPixelID({
        issuer: "https://id.example/auth/v1",
        clientId: "client",
        redirectUri: "https://app.example/callback",
        logoutUri: "https://evil.example/",
        allowedRedirects: [
          "https://app.example/callback",
          "https://evil.example/",
        ],
      }),
    ).toThrow(/Logout/);
  });
  it("requires HTTPS issuer", () => {
    expect(() =>
      createPixelID({
        issuer: "http://id.example",
        clientId: "client",
        redirectUri: "https://app.example/callback",
        logoutUri: "https://app.example/",
        allowedRedirects: [],
      }),
    ).toThrow(/HTTPS/);
  });
});

it("uses the production GitHub confirmation callback", async () => {
  const {pixelIDCallback} = await import("../src/deployment");
  expect(pixelIDCallback).toBe("https://hellven73.github.io/pixelid/?callback=1");
});
