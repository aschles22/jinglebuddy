import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../../lib/supabase/parent-pin-context", () => ({
  validateParentStepUpForHousehold: vi.fn(async () => false),
}));

import { PARENT_STEP_UP_POLICY } from "../../lib/supabase/parent-step-up-policy";

describe("parent step-up policy", () => {
  it("does not enforce PIN step-up on any operation until founder policy is decided", () => {
    expect(Object.values(PARENT_STEP_UP_POLICY).every((required) => required === false)).toBe(true);
  });
});
