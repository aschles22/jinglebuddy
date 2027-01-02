import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { approveKidDevicePairingRequest } from "@/lib/supabase/device-pairing-registry";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { enforceParentStepUpIfRequired, parentStepUpRequiredResponse } from "@/lib/supabase/parent-step-up-policy";
import { recordHouseholdSecurityEvent } from "@/lib/supabase/household-notifications";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { readAdultSessionKeyFromCookies } from "@/lib/supabase/session-lifecycle";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Pairing is not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(NextResponse.json({ error: originCheck.error }, { status: originCheck.status }));
  }

  let body: { householdId?: unknown; requestId?: unknown; token?: unknown };
  try {
    body = await request.json();
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request." }, { status: 400 }));
  }

  if (typeof body.householdId !== "string" || typeof body.requestId !== "string" || typeof body.token !== "string") {
    return privateAuthResponse(NextResponse.json({ error: "householdId, requestId and token are required." }, { status: 400 }));
  }

  try {
    const sessionKey = await readAdultSessionKeyFromCookies();
    if (!sessionKey) {
      return privateAuthResponse(NextResponse.json({ error: "Application session required." }, { status: 401 }));
    }
    const context = await resolveParentPinContext(body.householdId);
    if (!context) {
      return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
    }
    if (!(await enforceParentStepUpIfRequired("approveKidDevice", context.householdId, context))) {
      return parentStepUpRequiredResponse();
    }
    const service = createSupabaseServiceRoleClient();
    const ok = await approveKidDevicePairingRequest(
      service,
      context.userId,
      sessionKey,
      context.householdId,
      body.requestId,
      body.token,
    );
    if (!ok) {
      return privateAuthResponse(
        NextResponse.json({ error: "Child pairing could not be approved (expired, invalid, wrong mode, or already used)." }, { status: 409 }),
      );
    }
    await recordHouseholdSecurityEvent(service, {
      householdId: context.householdId,
      actorUserId: context.userId,
      eventType: "pairing_approved",
      summary: "Child device pairing approved.",
    });
    return privateAuthResponse(NextResponse.json({ approved: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Pairing approval is temporarily unavailable." }, { status: 503 }));
  }
}
