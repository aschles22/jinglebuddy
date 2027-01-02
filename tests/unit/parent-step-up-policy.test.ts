import { beforeEach, describe, expect, it, vi } from "vitest";

const { validateParentStepUpForHousehold } = vi.hoisted(() => ({
  validateParentStepUpForHousehold: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/supabase/parent-pin-context", () => ({
  validateParentStepUpForHousehold,
}));

import {
  PARENT_STEP_UP_POLICY,
  enforceParentStepUpIfRequired,
} from "../../lib/supabase/parent-step-up-policy";

const householdId = "11111111-1111-4111-8111-111111111111";

describe("parent step-up policy", () => {
  beforeEach(() => {
    validateParentStepUpForHousehold.mockReset();
  });

  it("enforces the founder-approved gated operations only", () => {
    expect(PARENT_STEP_UP_POLICY).toEqual({
      createMission: false,
      editMission: false,
      assignMission: false,
      approveMission: true,
      redoMission: false,
      approveParentDevice: true,
      approveKidDevice: true,
      cancelPairing: false,
      renameDevice: false,
      revokeDevice: true,
      requestPinRecovery: false,
      approvePinRecovery: true,
      completePinRecovery: false,
      cancelPinRecovery: false,
      signOutEverywhere: false,
    });
  });

  it.each([
    "approveMission",
    "approveParentDevice",
    "approveKidDevice",
    "revokeDevice",
    "approvePinRecovery",
  ] as const)("%s requires a fresh step-up", async (operation) => {
    validateParentStepUpForHousehold.mockResolvedValue(false);
    await expect(enforceParentStepUpIfRequired(operation, householdId)).resolves.toBe(false);
    expect(validateParentStepUpForHousehold).toHaveBeenCalledWith(householdId, undefined);

    validateParentStepUpForHousehold.mockResolvedValue(true);
    await expect(enforceParentStepUpIfRequired(operation, householdId)).resolves.toBe(true);
  });

  it.each([
    "createMission",
    "editMission",
    "assignMission",
    "redoMission",
    "cancelPairing",
    "renameDevice",
    "requestPinRecovery",
    "completePinRecovery",
    "cancelPinRecovery",
    "signOutEverywhere",
  ] as const)("%s stays ungated", async (operation) => {
    await expect(enforceParentStepUpIfRequired(operation, householdId)).resolves.toBe(true);
    expect(validateParentStepUpForHousehold).not.toHaveBeenCalled();
  });
});
