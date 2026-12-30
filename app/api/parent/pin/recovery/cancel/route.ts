import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import {
  hashParentPinRecoveryToken,
  readParentPinRecoveryToken,
  clearParentPinRecoveryCookie,
} from "@/lib/supabase/parent-pin-recovery";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 1024;

export async function POST(request: Request) {
  try {
    const siteUrl = getConfiguredSiteUrl();
    if (request.headers.get("origin") !== siteUrl.origin) {
      return privateAuthResponse(NextResponse.json({ error: "Invalid request origin." }, { status: 403 }));
    }
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return privateAuthResponse(NextResponse.json({ error: "Request body too large." }, { status: 413 }));
    }
    let body: unknown;
    try { body = raw ? JSON.parse(raw) : {}; }
    catch { return privateAuthResponse(NextResponse.json({ error: "Invalid JSON body." }, { status: 400 })); }
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body as Record<string, unknown>).some((key) => key !== "householdId") ||
        typeof (body as Record<string, unknown>).householdId !== "string") {
      return privateAuthResponse(NextResponse.json({ error: "A valid householdId is required." }, { status: 400 }));
    }
    const householdId = (body as Record<string, string>).householdId;
    const context = await resolveParentPinContext(householdId);
    const token = await readParentPinRecoveryToken();
    if (!context || !token || token.length < 32) {
      return privateAuthResponse(NextResponse.json({ error: "No cancellable recovery request exists on this device." }, { status: 409 }));
    }
    const service = createSupabaseServiceRoleClient();
    const { data, error } = await service.rpc("cancel_parent_pin_recovery_request", {
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_device_id: context.deviceId,
      p_session_key_hash: context.sessionKeyHash,
      p_token_hash: hashParentPinRecoveryToken(token),
    });
    if (error) {
      return privateAuthResponse(NextResponse.json({ error: "PIN recovery cancellation is temporarily unavailable." }, { status: 503 }));
    }
    if (data !== true) {
      return privateAuthResponse(NextResponse.json({ error: "Recovery request could not be cancelled." }, { status: 409 }));
    }
    await clearParentPinRecoveryCookie();
    return privateAuthResponse(NextResponse.json({ cancelled: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "PIN recovery cancellation is temporarily unavailable." }, { status: 503 }));
  }
}
