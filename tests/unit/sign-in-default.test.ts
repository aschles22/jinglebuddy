import { afterEach, describe, expect, it, vi } from "vitest";
import { getLocalParentSignInEmail } from "../../lib/supabase/sign-in-default";

afterEach(() => vi.unstubAllEnvs());

describe("getLocalParentSignInEmail", () => {
  it("returns the configured synthetic email in local development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("JINGLEBUDDY_LOCAL_PARENT_EMAIL", "parent@jinglebuddy.test");
    expect(getLocalParentSignInEmail()).toBe("parent@jinglebuddy.test");
  });

  it("returns no default when local configuration is absent", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(getLocalParentSignInEmail()).toBe("");
  });

  it("does not prefill hosted production or UAT", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("JINGLEBUDDY_LOCAL_PARENT_EMAIL", "parent@jinglebuddy.test");
    expect(getLocalParentSignInEmail()).toBe("");
  });

  it("does not return malformed configuration", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("JINGLEBUDDY_LOCAL_PARENT_EMAIL", "not-an-email");
    expect(getLocalParentSignInEmail()).toBe("");
  });
});
