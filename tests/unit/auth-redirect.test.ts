import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getConfiguredSiteUrl,
  getSafeCallbackOrigin,
  getSafeCallbackOriginFromRequest,
  internalAuthRedirect,
  safeInternalPath,
} from "../../lib/supabase/auth-redirect";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
const originalExtraOrigins = process.env.JINGLEBUDDY_DEV_EXTRA_ORIGINS;

afterEach(() => {
  if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  if (originalExtraOrigins === undefined) delete process.env.JINGLEBUDDY_DEV_EXTRA_ORIGINS;
  else process.env.JINGLEBUDDY_DEV_EXTRA_ORIGINS = originalExtraOrigins;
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

describe("getSafeCallbackOriginFromRequest", () => {
  it("uses the browser Host header when Next.js request.url reports localhost", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    const request = new Request("http://localhost:3000/auth/callback?code=abc", {
      headers: { host: "127.0.0.1:3000" },
    });
    expect(getSafeCallbackOriginFromRequest(request)?.origin).toBe("http://127.0.0.1:3000");
  });

  it("keeps localhost when that is the browser Host", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    const request = new Request("http://localhost:3000/auth/callback?code=abc", {
      headers: { host: "localhost:3000" },
    });
    expect(getSafeCallbackOriginFromRequest(request)?.origin).toBe("http://localhost:3000");
  });

  it("rejects a spoofed Host even if request.url looks local", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    const request = new Request("http://localhost:3000/auth/callback?code=abc", {
      headers: { host: "evil.example" },
    });
    expect(getSafeCallbackOriginFromRequest(request)).toBeNull();
  });

  it("preserves HTTPS for an explicitly configured development tunnel host", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://phone-test.trycloudflare.example";
    process.env.JINGLEBUDDY_DEV_EXTRA_ORIGINS = "https://phone-test.trycloudflare.example";
    vi.stubEnv("NODE_ENV", "development");
    const request = new Request("http://localhost:3000/auth/callback?code=abc", {
      headers: { host: "phone-test.trycloudflare.example" },
    });
    expect(getSafeCallbackOriginFromRequest(request)?.origin).toBe("https://phone-test.trycloudflare.example");
  });

  it("rejects an HTTPS tunnel host that is not on the development allowlist", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    delete process.env.JINGLEBUDDY_DEV_EXTRA_ORIGINS;
    vi.stubEnv("NODE_ENV", "development");
    const request = new Request("https://phone-test.trycloudflare.example/auth/callback?code=abc", {
      headers: { host: "phone-test.trycloudflare.example" },
    });
    expect(getSafeCallbackOriginFromRequest(request)).toBeNull();
  });

  it("does not accept a development tunnel origin in production", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://jinglebuddy.example";
    process.env.JINGLEBUDDY_DEV_EXTRA_ORIGINS = "https://phone-test.trycloudflare.example";
    vi.stubEnv("NODE_ENV", "production");
    const request = new Request("https://phone-test.trycloudflare.example/auth/callback?code=abc", {
      headers: { host: "phone-test.trycloudflare.example" },
    });
    expect(getSafeCallbackOriginFromRequest(request)).toBeNull();
  });
});

describe("internalAuthRedirect", () => {
  it("issues a host-relative redirect so loopback cookies stay on the requesting host", () => {
    const response = internalAuthRedirect("/parent");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/parent");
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

  it("allows a local loopback HTTP site URL even when NODE_ENV is production", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "production");
    expect(getConfiguredSiteUrl().origin).toBe("http://127.0.0.1:3000");
    expect(getSafeCallbackOrigin(new URL("http://localhost:3000/auth/callback"))?.origin).toBe("http://localhost:3000");
  });

  it("accepts a local development origin", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    vi.stubEnv("NODE_ENV", "development");
    expect(getConfiguredSiteUrl().origin).toBe("http://localhost:3000");
  });
});
