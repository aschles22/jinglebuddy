import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { hashParentPin, clearParentStepUpCookie } from "@/lib/supabase/parent-pin";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import {
  hashParentPinRecoveryToken,
  readParentPinRecoveryToken,
  clearParentPinRecoveryCookie,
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
    if (Object.keys(value).some((key) => !["householdId", "pin"].includes(key)) ||
        typeof value.householdId !== "string" || !UUID.test(value.householdId) ||
        typeof value.pin !== "string" || !/^\d{6,12}$/.test(value.pin)) {
      return privateAuthResponse(NextResponse.json({ error: "Valid householdId and a 6–12 digit PIN are required." }, { status: 400 }));
    }

    const context = await resolveParentPinContext(value.householdId);
    const token = await readParentPinRecoveryToken();
    if (!context || !token || token.length < 32) {
      return privateAuthResponse(NextResponse.json({ error: "A valid pending recovery request is required on this device." }, { status: 403 }));
    }
    const service = createSupabaseServiceRoleClient();
    const { data: reserveData, error: reserveError } = await service.rpc(
      "reserve_parent_pin_recovery_completion_attempt",
      {
        p_user_id: context.userId,
        p_household_id: context.householdId,
        p_device_id: context.deviceId,
        p_session_key_hash: context.sessionKeyHash,
      },
    );
    const reservation = Array.isArray(reserveData) ? reserveData[0] : reserveData;
    if (reserveError || !reservation || typeof reservation.allowed !== "boolean") {
      return privateAuthResponse(NextResponse.json({ error: "PIN recovery is temporarily unavailable." }, { status: 503 }));
    }
    if (!reservation.allowed) {
      const retryAfter = typeof reservation.retry_after_seconds === "number"
        ? Math.max(1, reservation.retry_after_seconds)
        : 30;
      return privateAuthResponse(NextResponse.json(
        { error: "PIN recovery is temporarily rate-limited. Try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      ));
    }

    const passwordHash = await hashParentPin(value.pin);
    const { data, error } = await service.rpc("complete_parent_pin_recovery", {
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_requesting_device_id: context.deviceId,
      p_requesting_session_key_hash: context.sessionKeyHash,
      p_token_hash: hashParentPinRecoveryToken(token),
      p_password_hash: passwordHash,
    });
    if (error || typeof data !== "number") {
      return privateAuthResponse(NextResponse.json({ error: "Recovery approval is missing, expired, or no longer valid." }, { status: 409 }));
    }

    await clearParentPinRecoveryCookie();
    await clearParentStepUpCookie();
    await recordHouseholdSecurityEvent(service, {
      householdId: context.householdId,
      actorUserId: context.userId,
      deviceId: context.deviceId,
      eventType: "pin_recovery_completed",
      summary: "Parent PIN recovery was completed.",
    });
    return privateAuthResponse(NextResponse.json({ configured: true, recovered: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "PIN recovery is temporarily unavailable." }, { status: 503 }));
  }
}
