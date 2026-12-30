import { afterEach, describe, expect, it, vi } from "vitest";
import { getConfiguredSiteUrl, getSafeCallbackOrigin, safeInternalPath } from "../../lib/supabase/auth-redirect";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  vi.unstubAllEnvs();
});

describe("safeInternalPath", () => {
  it("accepts local paths with query and fragment", () => {
    expect(safeInternalPath("/parent?tab=devices#trusted")).toBe("/parent?tab=devices#trusted");
  });

  it.each(["https://evil.example", "//evil.example", "/\\\\evil.example", String.fromCharCode(0) + "/evil", ""])(
    "rejects unsafe redirect %s",
    (value) => expect(safeInternalPath(value)).toBe("/parent"),
  );
});

describe("getSafeCallbackOrigin", () => {
  it("preserves either supported loopback origin in development", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    expect(getSafeCallbackOrigin(new URL("http://127.0.0.1:3000/auth/callback"))?.origin).toBe("http://127.0.0.1:3000");
    expect(getSafeCallbackOrigin(new URL("http://localhost:3000/auth/callback"))?.origin).toBe("http://localhost:3000");
  });

  it("rejects an untrusted callback host", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    expect(getSafeCallbackOrigin(new URL("https://attacker.example/auth/callback"))).toBeNull();
  });

  it("accepts only the configured origin in production", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://jinglebuddy.example";
    vi.stubEnv("NODE_ENV", "production");
    expect(getSafeCallbackOrigin(new URL("https://jinglebuddy.example/auth/callback"))?.origin).toBe("https://jinglebuddy.example");
    expect(getSafeCallbackOrigin(new URL("http://localhost:3000/auth/callback"))).toBeNull();
  });
});

describe("getConfiguredSiteUrl", () => {
  it("requires a configured origin", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(() => getConfiguredSiteUrl()).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it("rejects insecure production origins", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://jinglebuddy.example";
    vi.stubEnv("NODE_ENV", "production");
    expect(() => getConfiguredSiteUrl()).toThrow(/HTTPS/);
  });

  it("accepts a local development origin", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    vi.stubEnv("NODE_ENV", "development");
    expect(getConfiguredSiteUrl().origin).toBe("http://localhost:3000");
  });
});
