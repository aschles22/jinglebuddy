import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signInWithOtp = vi.fn(async () => ({ error: null }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { signInWithOtp } }),
}));

import { POST } from "@/app/api/auth/magic-link/route";

function request(email: string, origin = "http://127.0.0.1:3000") {
  return new Request(`${origin}/api/auth/magic-link`, {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams({ email }),
  });
}

describe("POST /api/auth/magic-link", () => {
  beforeEach(() => {
    signInWithOtp.mockClear();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://127.0.0.1:3000");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(["parent@jinglebuddy.test", "sam.s@example.com"])("accepts %s", async (email) => {
    const response = await POST(request(email));
    expect(response.status).toBe(303);
    expect(signInWithOtp).toHaveBeenCalledOnce();
    expect(signInWithOtp).toHaveBeenCalledWith({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: "http://127.0.0.1:3000/auth/callback?next=%2Fauth%2Fcomplete",
      },
    });
  });

  it("accepts localhost in local development and keeps the callback on that host", async () => {
    const response = await POST(request("parent@jinglebuddy.test", "http://localhost:3000"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost:3000/auth/check-email");
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: "parent@jinglebuddy.test",
      options: {
        shouldCreateUser: false,
        emailRedirectTo: "http://localhost:3000/auth/callback?next=%2Fauth%2Fcomplete",
      },
    });
  });

  it.each([
    "http://localhost:3001",
    "https://localhost:3000",
    "http://127.0.0.2:3000",
    "http://example.com:3000",
  ])("rejects non-allowlisted origin %s", async (origin) => {
    const response = await POST(request("parent@jinglebuddy.test", origin));
    expect(response.status).toBe(403);
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it("does not allow localhost as an alternate origin in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://app.jinglebuddy.com");
    const response = await POST(request("parent@jinglebuddy.test", "http://localhost:3000"));
    expect(response.status).toBe(403);
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it.each(["not-an-email", "two words@example.com", "a@b"])("rejects %s", async (email) => {
    const response = await POST(request(email));
    expect(response.status).toBe(400);
    expect(signInWithOtp).not.toHaveBeenCalled();
  });
});
