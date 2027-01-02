import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import {
  validateParentStepUpForHousehold,
  type ParentPinContext,
} from "@/lib/supabase/parent-pin-context";

/**
 * Founder-approved PIN step-up policy (Issue #135, 2026-12-31).
 * Window is 5 minutes, bound to adult, household, device, session, and PIN version.
 */
export const PARENT_STEP_UP_POLICY = {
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
} as const;

export type ParentStepUpOperation = keyof typeof PARENT_STEP_UP_POLICY;

export const PARENT_STEP_UP_REQUIRED_ERROR = "Parent PIN step-up is required.";
export const PARENT_STEP_UP_REQUIRED_CODE = "step_up_required";

export async function enforceParentStepUpIfRequired(
  operation: ParentStepUpOperation,
  householdId: string,
  resolvedContext?: ParentPinContext | null,
): Promise<boolean> {
  if (!PARENT_STEP_UP_POLICY[operation]) return true;
  return validateParentStepUpForHousehold(householdId, resolvedContext);
}

export function parentStepUpRequiredResponse() {
  return privateAuthResponse(
    NextResponse.json(
      { error: PARENT_STEP_UP_REQUIRED_ERROR, code: PARENT_STEP_UP_REQUIRED_CODE },
      { status: 403 },
    ),
  );
}
