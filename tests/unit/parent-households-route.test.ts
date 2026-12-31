import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/parent/households/route";

const mocks = vi.hoisted(() => ({
  resolveAuthenticatedAdultWithSession: vi.fn(),
  createSupabaseServerClient: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
  readDeviceCredentialFromCookies: vi.fn(),
  validateParentDeviceCredentialViaServiceStrict: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
}));

vi.mock("@/lib/supabase/session-lifecycle", () => ({
  resolveAuthenticatedAdultWithSession: mocks.resolveAuthenticatedAdultWithSession,
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

vi.mock("@/lib/supabase/device-credentials", () => ({
  readDeviceCredentialFromCookies: mocks.readDeviceCredentialFromCookies,
}));

vi.mock("@/lib/supabase/device-credential-registry", () => ({
  validateParentDeviceCredentialViaServiceStrict: mocks.validateParentDeviceCredentialViaServiceStrict,
}));

const firstHousehold = "11111111-1111-4111-8111-111111111111";
const secondHousehold = "22222222-2222-4222-8222-222222222222";

function membershipQuery(data: unknown, error: unknown = null) {
  mocks.select.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValueOnce({ eq: mocks.eq }).mockReturnValueOnce({ data, error });
}

describe("GET /api/parent/households", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createSupabaseServerClient.mockResolvedValue({ from: vi.fn(() => ({ select: mocks.select })) });
    mocks.createSupabaseServiceRoleClient.mockReturnValue({});
    mocks.resolveAuthenticatedAdultWithSession.mockResolvedValue({ userId: "verified-adult" });
    mocks.readDeviceCredentialFromCookies.mockResolvedValue(null);
  });

  it("requires a verified adult and valid application session", async () => {
    mocks.resolveAuthenticatedAdultWithSession.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(401);
    expect(mocks.createSupabaseServerClient).toHaveBeenCalledOnce();
    expect(mocks.select).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("returns only distinct active household selectors from the caller's RLS-scoped membership rows", async () => {
    membershipQuery([
      { household_id: firstHousehold },
      { household_id: firstHousehold },
      { household_id: secondHousehold },
      { household_id: null },
    ]);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      households: [
        { householdId: firstHousehold, label: "Household 1" },
        { householdId: secondHousehold, label: "Household 2" },
      ],
    });
    expect(mocks.resolveAuthenticatedAdultWithSession).toHaveBeenCalledOnce();
    expect(mocks.select).toHaveBeenCalledWith("household_id");
    expect(mocks.eq).toHaveBeenNthCalledWith(1, "user_id", "verified-adult");
    expect(mocks.eq).toHaveBeenNthCalledWith(2, "status", "active");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("scopes household selectors to the paired parent device household", async () => {
    membershipQuery([
      { household_id: firstHousehold },
      { household_id: secondHousehold },
    ]);
    mocks.readDeviceCredentialFromCookies.mockResolvedValue("device-credential");
    mocks.validateParentDeviceCredentialViaServiceStrict.mockResolvedValue({
      deviceId: "device-1",
      householdId: secondHousehold,
    });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      households: [{ householdId: secondHousehold, label: "Household 2" }],
    });
  });

  it("keeps each household label stable when Supabase returns membership rows in a different order", async () => {
    membershipQuery([
      { household_id: secondHousehold },
      { household_id: firstHousehold },
    ]);
    const firstResponse = await GET();
    const firstBody = await firstResponse.json();

    membershipQuery([
      { household_id: firstHousehold },
      { household_id: secondHousehold },
    ]);
    const secondResponse = await GET();
    const secondBody = await secondResponse.json();

    expect(firstBody).toEqual(secondBody);
    expect(firstBody).toEqual({
      households: [
        { householdId: firstHousehold, label: "Household 1" },
        { householdId: secondHousehold, label: "Household 2" },
      ],
    });
  });

  it("does not accept or reflect client-supplied authority because it has no request selectors", async () => {
    membershipQuery([{ household_id: firstHousehold }]);

    const response = await GET();

    const body = await response.json();
    expect(body).not.toHaveProperty("userId");
    expect(body).not.toHaveProperty("role");
    expect(body).not.toHaveProperty("membershipId");
  });

  it("fails closed when the membership query fails", async () => {
    membershipQuery(null, new Error("RLS query failed"));

    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Household access is temporarily unavailable.",
    });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("fails closed when Supabase setup throws", async () => {
    mocks.createSupabaseServerClient.mockRejectedValue(new Error("not configured"));

    const response = await GET();

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
