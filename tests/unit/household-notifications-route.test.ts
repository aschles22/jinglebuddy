import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  resolveParentPinContext: vi.fn(),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({ getConfiguredSiteUrl: mocks.getConfiguredSiteUrl }));
vi.mock("@/lib/supabase/parent-pin-context", () => ({ resolveParentPinContext: mocks.resolveParentPinContext }));

import { GET as listNotifications } from "@/app/api/parent/notifications/route";
import { POST as markRead } from "@/app/api/parent/notifications/read/route";

const householdId = "11111111-1111-4111-8111-111111111111";
const otherHouseholdId = "99999999-9999-4999-8999-999999999999";
const notificationId = "22222222-2222-4222-8222-222222222222";

describe("household notification routes", () => {
  const rpc = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resolveParentPinContext.mockResolvedValue({
      userId: "33333333-3333-4333-8333-333333333333",
      householdId,
      service: { rpc },
    });
  });

  it("lists only the verified household notifications", async () => {
    rpc.mockResolvedValue({
      data: [{
        notification_id: notificationId,
        event_type: "device_paired",
        summary: "A parent device was paired to the household.",
        occurred_at: "2026-12-31T04:00:00Z",
        read_at: null,
      }],
      error: null,
    });
    const response = await listNotifications(new Request(
      `https://jinglebuddy.test/api/parent/notifications?householdId=${householdId}`,
    ));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ unreadCount: 1 });
    expect(rpc).toHaveBeenCalledWith("list_household_notifications", {
      p_user_id: "33333333-3333-4333-8333-333333333333",
      p_household_id: householdId,
    });
  });

  it("rejects a forged household selector", async () => {
    mocks.resolveParentPinContext.mockResolvedValue(null);
    const response = await listNotifications(new Request(
      `https://jinglebuddy.test/api/parent/notifications?householdId=${otherHouseholdId}`,
    ));
    expect(response.status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("marks a notification read only after Origin and parent context checks", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    const missingOrigin = await markRead(new Request("https://jinglebuddy.test/api/parent/notifications/read", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ householdId, notificationId }),
    }));
    expect(missingOrigin.status).toBe(403);

    const response = await markRead(new Request("https://jinglebuddy.test/api/parent/notifications/read", {
      method: "POST",
      headers: { origin: "https://jinglebuddy.test", "content-type": "application/json" },
      body: JSON.stringify({ householdId, notificationId }),
    }));
    expect(response.status).toBe(200);
  });
});
