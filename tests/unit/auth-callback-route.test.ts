import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/supabase/session-lifecycle", () => ({
  registerAdultSession: vi.fn(),
  writeAdultSessionCookie: vi.fn(),
}));

import { GET } from "@/app/auth/callback/route";

describe("GET /auth/callback", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://127.0.0.1:3000");
    vi.stubEnv("NODE_ENV", "development");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("rejects a missing code on the browser Host instead of switching loopback names", async () => {
    const response = await GET(
      new Request("http://localhost:3000/auth/callback", {
        headers: { host: "127.0.0.1:3000" },
      }),
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/sign-in?error=link-invalid");
  });

  it("rejects a spoofed Host without exchanging a code", async () => {
    const response = await GET(
      new Request("http://localhost:3000/auth/callback?code=abc&next=%2Fparent", {
        headers: { host: "evil.example" },
      }),
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://127.0.0.1:3000/sign-in?error=link-invalid");
  });
});
