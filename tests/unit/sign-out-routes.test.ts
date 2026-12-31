import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("http://localhost:3000")),
}));

vi.mock("../../lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
}));

vi.mock("../../lib/supabase/session-lifecycle", () => ({
  clearAdultSessionCookie: vi.fn().mockResolvedValue(undefined),
  readAdultSessionKeyFromCookies: vi.fn(),
  revokeAdultSession: vi.fn(),
  revokeAllAdultSessions: vi.fn(),
}));

vi.mock("../../lib/supabase/device-credentials", () => ({
  clearDeviceCredentialCookie: vi.fn().mockResolvedValue(undefined),
  readDeviceCredentialFromCookies: vi.fn(),
  revokeAllHouseholdDevicesForCaller: vi.fn(),
}));
vi.mock("../../lib/supabase/device-credential-registry", () => ({
  validateParentDeviceCredentialViaServiceStrict: vi.fn(),
}));
vi.mock("../../lib/supabase/parent-step-up-policy", () => ({
  enforceParentStepUpIfRequired: vi.fn(async () => true),
  parentStepUpRequiredResponse: vi.fn(),
}));

import { POST as signOut } from "../../app/api/auth/sign-out/route";
import { POST as signOutEverywhere } from "../../app/api/auth/sign-out-everywhere/route";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "../../lib/supabase/server";
import {
  clearAdultSessionCookie,
  readAdultSessionKeyFromCookies,
  revokeAdultSession,
  revokeAllAdultSessions,
} from "../../lib/supabase/session-lifecycle";
import {
  clearDeviceCredentialCookie,
  readDeviceCredentialFromCookies,
  revokeAllHouseholdDevicesForCaller,
} from "../../lib/supabase/device-credentials";
import { validateParentDeviceCredentialViaServiceStrict } from "../../lib/supabase/device-credential-registry";

const origin = "http://localhost:3000";
const userId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const sessionKey = "sess_" + "a".repeat(40);

function post(path: string) {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { origin },
  });
}

describe("POST /api/auth/sign-out (local)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails closed without application session cookie", async () => {
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } }, error: null }),
        signOut: vi.fn(),
      },
    } as never);
    vi.mocked(readAdultSessionKeyFromCookies).mockResolvedValue(null);

    const res = await signOut(post("/api/auth/sign-out"));
    expect(res.status).toBe(401);
    expect(revokeAdultSession).not.toHaveBeenCalled();
  });

  it("revokes via service-role then clears cookie and local Auth sign-out", async () => {
    const signOutAuth = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } }, error: null }),
        signOut: signOutAuth,
      },
    } as never);
    vi.mocked(createSupabaseServiceRoleClient).mockReturnValue({} as never);
    vi.mocked(readAdultSessionKeyFromCookies).mockResolvedValue(sessionKey);
    vi.mocked(revokeAdultSession).mockResolvedValue(true);

    const res = await signOut(post("/api/auth/sign-out"));
    expect(res.status).toBe(200);
    expect(revokeAdultSession).toHaveBeenCalledWith({}, userId, sessionKey);
    expect(clearAdultSessionCookie).toHaveBeenCalled();
    expect(signOutAuth).toHaveBeenCalledWith({ scope: "local" });
  });

  it("fails closed when registry revoke returns false", async () => {
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } }, error: null }),
        signOut: vi.fn(),
      },
    } as never);
    vi.mocked(createSupabaseServiceRoleClient).mockReturnValue({} as never);
    vi.mocked(readAdultSessionKeyFromCookies).mockResolvedValue(sessionKey);
    vi.mocked(revokeAdultSession).mockResolvedValue(false);

    const res = await signOut(post("/api/auth/sign-out"));
    expect(res.status).toBe(502);
  });
});

describe("POST /api/auth/sign-out-everywhere (global)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails closed without application session cookie", async () => {
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } }, error: null }),
        signOut: vi.fn(),
      },
    } as never);
    vi.mocked(readAdultSessionKeyFromCookies).mockResolvedValue(null);

    const res = await signOutEverywhere(post("/api/auth/sign-out-everywhere"));
    expect(res.status).toBe(401);
    expect(revokeAllHouseholdDevicesForCaller).not.toHaveBeenCalled();
    expect(revokeAllAdultSessions).not.toHaveBeenCalled();
  });

  it("revokes paired devices then all sessions, clears cookies, global Auth", async () => {
    const signOutAuth = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } }, error: null }),
        signOut: signOutAuth,
      },
    } as never);
    vi.mocked(createSupabaseServiceRoleClient).mockReturnValue({} as never);
    vi.mocked(readAdultSessionKeyFromCookies).mockResolvedValue(sessionKey);
    vi.mocked(readDeviceCredentialFromCookies).mockResolvedValue("device-credential-long-enough");
    vi.mocked(validateParentDeviceCredentialViaServiceStrict).mockResolvedValue({
      deviceId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      householdId: "11111111-1111-4111-8111-111111111111",
    });
    vi.mocked(revokeAllHouseholdDevicesForCaller).mockResolvedValue(2);
    vi.mocked(revokeAllAdultSessions).mockResolvedValue(3);

    const res = await signOutEverywhere(post("/api/auth/sign-out-everywhere"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      applicationSessionsRevoked: 3,
      devicesRevoked: 2,
    });
    expect(revokeAllHouseholdDevicesForCaller).toHaveBeenCalledWith({}, userId, sessionKey);
    expect(revokeAllAdultSessions).toHaveBeenCalledWith({}, userId);
    expect(clearAdultSessionCookie).toHaveBeenCalled();
    expect(clearDeviceCredentialCookie).toHaveBeenCalled();
    expect(signOutAuth).toHaveBeenCalledWith({ scope: "global" });
  });

  it("fails closed when device revoke fails", async () => {
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } }, error: null }),
        signOut: vi.fn(),
      },
    } as never);
    vi.mocked(createSupabaseServiceRoleClient).mockReturnValue({} as never);
    vi.mocked(readAdultSessionKeyFromCookies).mockResolvedValue(sessionKey);
    vi.mocked(readDeviceCredentialFromCookies).mockResolvedValue("device-credential-long-enough");
    vi.mocked(validateParentDeviceCredentialViaServiceStrict).mockResolvedValue({
      deviceId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      householdId: "11111111-1111-4111-8111-111111111111",
    });
    vi.mocked(revokeAllHouseholdDevicesForCaller).mockResolvedValue(null);

    const res = await signOutEverywhere(post("/api/auth/sign-out-everywhere"));
    expect(res.status).toBe(502);
    expect(revokeAllAdultSessions).not.toHaveBeenCalled();
  });
});
