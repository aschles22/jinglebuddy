import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signInWithOtp = vi.fn(async () => ({ error: null }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { signInWithOtp } }),
}));

import { POST } from "@/app/api/auth/magic-link/route";

function request(email: string) {
  return new Request("http://127.0.0.1:3000/api/auth/magic-link", {
    method: "POST",
    headers: { origin: "http://127.0.0.1:3000" },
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

  it.each(["not-an-email", "two words@example.com", "a@b"])("rejects %s", async (email) => {
    const response = await POST(request(email));
    expect(response.status).toBe(400);
    expect(signInWithOtp).not.toHaveBeenCalled();
  });
});
