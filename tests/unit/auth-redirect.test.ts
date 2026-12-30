import { afterEach, describe, expect, it } from "vitest";
import { getConfiguredSiteUrl, safeInternalPath } from "../../lib/supabase/auth-redirect";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  process.env.NODE_ENV = originalNodeEnv;
});

describe("safeInternalPath", () => {
  it("accepts local paths with query and fragment", () => {
    expect(safeInternalPath("/auth/complete?from=email#done")).toBe("/auth/complete?from=email#done");
  });

  it.each(["https://evil.example", "//evil.example", "/\\\\evil.example", "\\u0000/evil", ""])(
    "rejects unsafe redirect %s",
    (value) => expect(safeInternalPath(value)).toBe("/auth/complete"),
  );
});

describe("getConfiguredSiteUrl", () => {
  it("requires a configured origin", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(() => getConfiguredSiteUrl()).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it("rejects insecure production origins", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://jinglebuddy.example";
    process.env.NODE_ENV = "production";
    expect(() => getConfiguredSiteUrl()).toThrow(/HTTPS/);
  });

  it("accepts a local development origin", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    process.env.NODE_ENV = "development";
    expect(getConfiguredSiteUrl().origin).toBe("http://localhost:3000");
  });
});
