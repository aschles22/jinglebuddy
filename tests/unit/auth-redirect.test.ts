import { afterEach, describe, expect, it, vi } from "vitest";
import { getConfiguredSiteUrl, safeInternalPath } from "../../lib/supabase/auth-redirect";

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
