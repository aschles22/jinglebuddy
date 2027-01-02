import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { enforceParentStepUpIfRequired, parentStepUpRequiredResponse } from "@/lib/supabase/parent-step-up-policy";
import { recordHouseholdSecurityEvent } from "@/lib/supabase/household-notifications";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Approval requires a fresh magic-link-created session on a different paired device. */
export async function POST(request: Request) {
  try {
    const originCheck = checkMutationOrigin(request);
    if (!originCheck.ok) {
      return privateAuthResponse(NextResponse.json({ error: originCheck.error }, { status: originCheck.status }));
    }
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return privateAuthResponse(NextResponse.json({ error: "Request body too large." }, { status: 413 }));
    }
    let body: unknown;
    try { body = raw ? JSON.parse(raw) : {}; }
    catch { return privateAuthResponse(NextResponse.json({ error: "Invalid JSON body." }, { status: 400 })); }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return privateAuthResponse(NextResponse.json({ error: "Invalid request body." }, { status: 400 }));
    }
    const value = body as Record<string, unknown>;
    if (Object.keys(value).some((key) => !["householdId", "requestId"].includes(key)) ||
        typeof value.householdId !== "string" || !UUID.test(value.householdId) ||
        typeof value.requestId !== "string" || !UUID.test(value.requestId)) {
      return privateAuthResponse(NextResponse.json({ error: "Valid householdId and requestId are required." }, { status: 400 }));
    }

    const context = await resolveParentPinContext(value.householdId);
    if (!context) {
      return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
    }
    if (!(await enforceParentStepUpIfRequired("approvePinRecovery", context.householdId, context))) {
      return parentStepUpRequiredResponse();
    }
    const service = createSupabaseServiceRoleClient();
    const { data, error } = await service.rpc("approve_parent_pin_recovery_request", {
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_approving_device_id: context.deviceId,
      p_approving_session_key_hash: context.sessionKeyHash,
      p_request_id: value.requestId,
    });
    if (error || data !== true) {
      return privateAuthResponse(NextResponse.json({
        error: "Approval was rejected. Confirm this is the same adult account on a different trusted device with a recently refreshed sign-in.",
      }, { status: 409 }));
    }
    await recordHouseholdSecurityEvent(service, {
      householdId: context.householdId,
      actorUserId: context.userId,
      deviceId: context.deviceId,
      eventType: "pin_recovery_approved",
      summary: "Parent PIN recovery was approved on a trusted device.",
    });
    return privateAuthResponse(NextResponse.json({ approved: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "PIN recovery approval is temporarily unavailable." }, { status: 503 }));
  }
}
