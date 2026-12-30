import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../app/api/parent/household-context/route";
import { resolveActiveAdultHouseholdContext } from "../../lib/supabase/auth-session";
import { createSupabaseServerClient } from "../../lib/supabase/server";

vi.mock("../../lib/supabase/auth-session", () => ({
  resolveActiveAdultHouseholdContext: vi.fn(),
}));

vi.mock("../../lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("../../lib/supabase/session-lifecycle", () => ({
  readAdultSessionKeyFromCookies: vi.fn().mockResolvedValue(null),
}));

const householdId = "11111111-1111-4111-8111-111111111111";

function request(path: string) {
  return new Request(`http://localhost:3000${path}`);
}

describe("GET /api/parent/household-context", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createSupabaseServerClient).mockResolvedValue({} as never);
  });

  it("requires a household selector without creating a Supabase client", async () => {
    const response = await GET(request("/api/parent/household-context"));

    expect(response.status).toBe(400);
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("fails closed when adult identity or active membership cannot be verified", async () => {
    vi.mocked(resolveActiveAdultHouseholdContext).mockResolvedValue(null);

    const response = await GET(
      request(`/api/parent/household-context?householdId=${householdId}`),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: "Active household access could not be verified.",
    });
    expect(resolveActiveAdultHouseholdContext).toHaveBeenCalledWith({}, householdId, { sessionKey: null });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("returns only the verified household selector for an active adult membership", async () => {
    vi.mocked(resolveActiveAdultHouseholdContext).mockResolvedValue({
      userId: "verified-adult-user",
      householdId,
      membershipId: "22222222-2222-4222-8222-222222222222",
    });

    const response = await GET(
      request(`/api/parent/household-context?householdId=${householdId}`),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ authorized: true, householdId });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("ignores forged actor, role, and mode query parameters", async () => {
    vi.mocked(resolveActiveAdultHouseholdContext).mockResolvedValue({
      userId: "verified-adult-user",
      householdId,
      membershipId: "22222222-2222-4222-8222-222222222222",
    });

    const response = await GET(
      request(
        `/api/parent/household-context?householdId=${householdId}&userId=attacker&role=parent&mode=parent`,
      ),
    );

    expect(response.status).toBe(200);
    expect(resolveActiveAdultHouseholdContext).toHaveBeenCalledOnce();
    expect(resolveActiveAdultHouseholdContext).toHaveBeenCalledWith({}, householdId, { sessionKey: null });
    const body = await response.json();
    expect(body).toEqual({ authorized: true, householdId });
    expect(body).not.toHaveProperty("userId");
    expect(body).not.toHaveProperty("role");
  });

  it("fails closed for a malformed household selector", async () => {
    vi.mocked(resolveActiveAdultHouseholdContext).mockResolvedValue(null);

    const response = await GET(
      request("/api/parent/household-context?householdId=not-a-uuid"),
    );

    expect(response.status).toBe(403);
    expect(resolveActiveAdultHouseholdContext).toHaveBeenCalledOnce();
    expect(resolveActiveAdultHouseholdContext).toHaveBeenCalledWith({}, "not-a-uuid", { sessionKey: null });
    expect(await response.json()).toEqual({
      error: "Active household access could not be verified.",
    });
  });

  it("returns a non-cacheable service error when server client setup fails", async () => {
    vi.mocked(createSupabaseServerClient).mockRejectedValue(new Error("not configured"));

    const response = await GET(
      request(`/api/parent/household-context?householdId=${householdId}`),
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("returns a non-cacheable service error when the authorization resolver throws", async () => {
    vi.mocked(resolveActiveAdultHouseholdContext).mockRejectedValue(
      new Error("membership lookup failed"),
    );

    const response = await GET(
      request(`/api/parent/household-context?householdId=${householdId}`),
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
