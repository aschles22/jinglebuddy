import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const sendSecurityEmail = vi.fn();
vi.mock("@/lib/supabase/security-mailer", () => ({
  sendSecurityEmail: (...args: unknown[]) => sendSecurityEmail(...args),
}));

import { recordHouseholdSecurityEvent } from "@/lib/supabase/household-notifications";

describe("recordHouseholdSecurityEvent", () => {
  const rpc = vi.fn();
  const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    sendSecurityEmail.mockResolvedValue(true);
  });

  afterEach(() => {
    errorSpy.mockClear();
  });

  it("logs a redacted diagnostic when the event RPC fails and still attempts email", async () => {
    rpc.mockImplementation(async (name: string) => {
      if (name === "record_household_security_event") {
        return { data: null, error: { code: "57014", message: "secret parent@example.test" } };
      }
      return { data: [{ email: "adult@example.test" }], error: null };
    });

    await recordHouseholdSecurityEvent({ rpc } as never, {
      householdId: "11111111-1111-4111-8111-111111111111",
      eventType: "device_paired",
      summary: "A parent device was paired to the household.",
    });

    expect(errorSpy).toHaveBeenCalledWith("household security event diagnostic", {
      eventType: "device_paired",
      code: "57014",
    });
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("adult@example.test");
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("parent@example.test");
    expect(sendSecurityEmail).toHaveBeenCalled();
  });

  it("sends household emails concurrently and logs delivery failures without addresses", async () => {
    rpc.mockImplementation(async (name: string) => {
      if (name === "record_household_security_event") return { data: "event", error: null };
      return {
        data: [{ email: "one@example.test" }, { email: "two@example.test" }],
        error: null,
      };
    });
    sendSecurityEmail
      .mockResolvedValueOnce(true)
      .mockRejectedValueOnce(Object.assign(new Error("smtp down"), { code: "email_down" }));

    await recordHouseholdSecurityEvent({ rpc } as never, {
      householdId: "11111111-1111-4111-8111-111111111111",
      eventType: "device_revoked",
      summary: "A device was disconnected.",
    });

    expect(sendSecurityEmail).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalledWith("household security event diagnostic", {
      eventType: "device_revoked",
      code: "email_down",
    });
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("one@example.test");
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("two@example.test");
  });
});
