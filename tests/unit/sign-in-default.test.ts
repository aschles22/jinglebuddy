import { afterEach, describe, expect, it, vi } from "vitest";
import { getLocalParentSignInEmail } from "../../lib/supabase/sign-in-default";

afterEach(() => vi.unstubAllEnvs());

describe("getLocalParentSignInEmail", () => {
  it("returns the configured synthetic email in local development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("JINGLEBUDDY_LOCAL_PARENT_EMAIL", "parent@jinglebuddy.test");
    expect(getLocalParentSignInEmail()).toBe("parent@jinglebuddy.test");
  });

  it("keeps the value editable by leaving it to the form default only", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("JINGLEBUDDY_LOCAL_PARENT_EMAIL", "parent@jinglebuddy.test");
    expect(getLocalParentSignInEmail()).toBe("parent@jinglebuddy.test");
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
