import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signInWithOtp = vi.fn(
  async (): Promise<{ error: { message: string; code?: string; status?: number } | null }> => ({ error: null })
);

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { signInWithOtp } }),
}));

import { POST } from "@/app/api/auth/magic-link/route";

function request(email: string, origin = "http://127.0.0.1:3000", next?: string) {
  const form = new URLSearchParams({ email });
  if (next !== undefined) form.set("next", next);
  return new Request(`${origin}/api/auth/magic-link`, {
    method: "POST",
    headers: { origin },
    body: form,
  });
}

describe("POST /api/auth/magic-link", () => {
  beforeEach(() => {
    signInWithOtp.mockClear();
    signInWithOtp.mockResolvedValue({ error: null });
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://127.0.0.1:3000");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(["parent@jinglebuddy.test", "sam.s@example.com"])("accepts %s and defaults to parent dashboard", async (email) => {
    const response = await POST(request(email));
    expect(response.status).toBe(303);
    expect(signInWithOtp).toHaveBeenCalledOnce();
    expect(signInWithOtp).toHaveBeenCalledWith({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: "http://127.0.0.1:3000/auth/callback?next=%2Fparent",
      },
    });
  });

  it("preserves an explicitly requested safe destination", async () => {
    await POST(request("parent@jinglebuddy.test", "http://127.0.0.1:3000", "/parent?tab=devices"));
    expect(signInWithOtp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({
        emailRedirectTo: "http://127.0.0.1:3000/auth/callback?next=%2Fparent%3Ftab%3Ddevices",
      }),
    }));
  });

  it("replaces an unsafe destination with the parent dashboard", async () => {
    await POST(request("parent@jinglebuddy.test", "http://127.0.0.1:3000", "https://evil.example"));
    expect(signInWithOtp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({
        emailRedirectTo: "http://127.0.0.1:3000/auth/callback?next=%2Fparent",
      }),
    }));
  });

  it("accepts localhost in local development and keeps the callback on that host", async () => {
    const response = await POST(request("parent@jinglebuddy.test", "http://localhost:3000"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost:3000/auth/check-email");
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: "parent@jinglebuddy.test",
      options: {
        shouldCreateUser: false,
        emailRedirectTo: "http://localhost:3000/auth/callback?next=%2Fparent",
      },
    });
  });

  it("returns 503 when signInWithOtp reports an infrastructure error", async () => {
    signInWithOtp.mockResolvedValueOnce({ error: { message: "redirect not allowed" } });
    const response = await POST(request("parent@jinglebuddy.test"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Sign-in is temporarily unavailable." });
  });

  it.each([
    { message: "Signups not allowed for otp", code: "otp_disabled", status: 422 },
    { message: "User not found", code: "user_not_found", status: 400 },
    { message: "For security purposes, you can only request this after 0 seconds.", code: "over_email_send_rate_limit", status: 429 },
  ])("does not reveal registration state for $code", async (error) => {
    signInWithOtp.mockResolvedValueOnce({ error });
    const response = await POST(request("nobody-unknown@example.invalid"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://127.0.0.1:3000/auth/check-email");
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
