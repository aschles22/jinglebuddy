import { afterEach, describe, expect, it, vi } from "vitest";
import { checkMutationOrigin, checkReadOrigin } from "../../lib/supabase/request-origin";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  vi.unstubAllEnvs();
});

function request(origin?: string) {
  return new Request("http://127.0.0.1:3000/api/parent/missions", {
    method: "POST",
    headers: origin ? { origin } : undefined,
  });
}

describe("checkMutationOrigin", () => {
  it("rejects a missing Origin", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    expect(checkMutationOrigin(request())).toEqual({
      ok: false,
      status: 403,
      error: "Invalid request origin.",
    });
  });

  it("rejects a wrong Origin", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    expect(checkMutationOrigin(request("https://attacker.example"))).toMatchObject({
      ok: false,
      status: 403,
    });
  });

  it("accepts the configured Origin", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://jinglebuddy.example";
    vi.stubEnv("NODE_ENV", "production");
    expect(checkMutationOrigin(request("https://jinglebuddy.example"))).toEqual({
      ok: true,
      origin: "https://jinglebuddy.example",
    });
  });

  it.each(["http://127.0.0.1:3000", "http://localhost:3000"])(
    "accepts local loopback Origin %s",
    (origin) => {
      process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
      vi.stubEnv("NODE_ENV", "development");
      expect(checkMutationOrigin(request(origin))).toEqual({ ok: true, origin });
    },
  );

  it("rejects localhost as an alternate Origin in production", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://jinglebuddy.example";
    vi.stubEnv("NODE_ENV", "production");
    expect(checkMutationOrigin(request("http://localhost:3000"))).toMatchObject({
      ok: false,
      status: 403,
    });
  });
});

describe("checkReadOrigin", () => {
  it("allows a missing Origin on reads", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    expect(checkReadOrigin(request())).toEqual({ ok: true, origin: null });
  });

  it("rejects a wrong Origin on reads", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    expect(checkReadOrigin(request("https://attacker.example"))).toMatchObject({
      ok: false,
      status: 403,
    });
  });
});
