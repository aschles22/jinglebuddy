import { validateParentStepUpForHousehold } from "@/lib/supabase/parent-pin-context";

/**
 * Founder policy for PIN step-up is still open on Issue #135.
 * Every operation stays unenforced until that matrix is decided.
 * Flip a single flag here later; do not infer enforcement from PIN verification.
 */
export const PARENT_STEP_UP_POLICY = {
  createMission: false,
  editMission: false,
  assignMission: false,
  approveMission: false,
  redoMission: false,
  approveParentDevice: false,
  approveKidDevice: false,
  cancelPairing: false,
  renameDevice: false,
  revokeDevice: false,
  requestPinRecovery: false,
  approvePinRecovery: false,
  completePinRecovery: false,
  cancelPinRecovery: false,
  signOutEverywhere: false,
} as const;

export type ParentStepUpOperation = keyof typeof PARENT_STEP_UP_POLICY;

export async function enforceParentStepUpIfRequired(
  operation: ParentStepUpOperation,
  householdId: string,
): Promise<boolean> {
  if (!PARENT_STEP_UP_POLICY[operation]) return true;
  return validateParentStepUpForHousehold(householdId);
}
