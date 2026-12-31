import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import {
  generateParentPinRecoveryToken,
  hashParentPinRecoveryToken,
  writeParentPinRecoveryCookie,
} from "@/lib/supabase/parent-pin-recovery";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { recordHouseholdSecurityEvent } from "@/lib/supabase/household-notifications";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
    if (Object.keys(value).some((key) => key !== "householdId") ||
        typeof value.householdId !== "string" || !UUID.test(value.householdId)) {
      return privateAuthResponse(NextResponse.json({ error: "A valid householdId is required." }, { status: 400 }));
    }

    const context = await resolveParentPinContext(value.householdId);
    if (!context) {
      return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
    }

    const token = generateParentPinRecoveryToken();
    const service = createSupabaseServiceRoleClient();
    const { data, error } = await service.rpc("create_parent_pin_recovery_request", {
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_device_id: context.deviceId,
      p_session_key_hash: context.sessionKeyHash,
      p_token_hash: hashParentPinRecoveryToken(token),
    });
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row || typeof row.request_id !== "string" || typeof row.expires_at !== "string") {
      const limited = error?.code === "54000";
      return privateAuthResponse(NextResponse.json(
        { error: limited ? "Recovery request limit reached. Try again later." : "PIN recovery is temporarily unavailable." },
        { status: limited ? 429 : 503 },
      ));
    }

    try {
      await writeParentPinRecoveryCookie(token);
    } catch {
      await service.rpc("cancel_parent_pin_recovery_request", {
        p_user_id: context.userId,
        p_household_id: context.householdId,
        p_device_id: context.deviceId,
        p_session_key_hash: context.sessionKeyHash,
        p_token_hash: hashParentPinRecoveryToken(token),
      });
      return privateAuthResponse(NextResponse.json({ error: "Unable to secure recovery request on this device." }, { status: 503 }));
    }

    await recordHouseholdSecurityEvent(service, {
      householdId: context.householdId,
      actorUserId: context.userId,
      deviceId: context.deviceId,
      eventType: "pin_recovery_requested",
      summary: "Parent PIN recovery was requested.",
    });
    return privateAuthResponse(NextResponse.json({
      requestId: row.request_id,
      expiresAt: row.expires_at,
      approvalRequiredOnAnotherTrustedDevice: true,
    }, { status: 201 }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "PIN recovery is temporarily unavailable." }, { status: 503 }));
  }
}
