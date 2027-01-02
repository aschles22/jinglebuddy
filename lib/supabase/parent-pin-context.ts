import "server-only";

import { resolveActiveAdultHouseholdContext } from "@/lib/supabase/auth-session";
import {
  hashParentStepUpToken,
  readParentStepUpTokenFromCookies,
} from "@/lib/supabase/parent-pin";
import { readDeviceCredentialFromCookies } from "@/lib/supabase/device-credentials";
import { validateParentDeviceCredentialViaServiceStrict } from "@/lib/supabase/device-credential-registry";
import {
  readAdultSessionKeyFromCookies,
  sessionKeyHashForRpc,
} from "@/lib/supabase/session-lifecycle";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";

export async function resolveParentPinContext(householdId: string) {
  const sessionKey = await readAdultSessionKeyFromCookies();
  if (!sessionKey) return null;

  const authClient = await createSupabaseServerClient();
  const adult = await resolveActiveAdultHouseholdContext(authClient, householdId, {
    sessionKey,
  });
  if (!adult) return null;

  const rawDeviceCredential = await readDeviceCredentialFromCookies();
  if (!rawDeviceCredential) return null;

  const service = createSupabaseServiceRoleClient();
  const device = await validateParentDeviceCredentialViaServiceStrict(
    service,
    rawDeviceCredential,
  );
  if (!device || device.householdId !== adult.householdId) return null;

  // Bind this independently registered adult session to exactly one parent-mode
  // device. A second device must complete a fresh magic-link sign-in and receive
  // its own jb_as session before it can approve recovery.
  const { data: bound, error: bindError } = await service.rpc(
    "bind_adult_session_to_parent_device",
    {
      p_user_id: adult.userId,
      p_session_key_hash: sessionKeyHashForRpc(sessionKey),
      p_household_id: adult.householdId,
      p_device_id: device.deviceId,
    },
  );
  if (bindError || bound !== true) return null;

  return {
    userId: adult.userId,
    householdId: adult.householdId,
    deviceId: device.deviceId,
    sessionKeyHash: sessionKeyHashForRpc(sessionKey),
    service,
  };
}

export type ParentPinContext = NonNullable<Awaited<ReturnType<typeof resolveParentPinContext>>>;


/**
 * PIN verification is a short-lived step-up, distinct from adult identity and
 * device trust. This helper currently has no callers. Sensitive operations must
 * call it explicitly once founder policy in Issue #135 designates them. Do not
 * treat a successful PIN verification as authorization for operations that do
 * not enforce step-up.
 */
export async function validateParentStepUpForHousehold(
  householdId: string,
  resolvedContext?: ParentPinContext | null,
): Promise<boolean> {
  if (resolvedContext && resolvedContext.householdId !== householdId) return false;
  const context = resolvedContext ?? await resolveParentPinContext(householdId);
  if (!context) return false;

  const token = await readParentStepUpTokenFromCookies();
  if (!token || token.length < 32) return false;

  const { data, error } = await context.service.rpc("validate_parent_step_up", {
    p_user_id: context.userId,
    p_household_id: context.householdId,
    p_device_id: context.deviceId,
    p_session_key_hash: context.sessionKeyHash,
    p_token_hash: hashParentStepUpToken(token),
  });
  return !error && data === true;
}
