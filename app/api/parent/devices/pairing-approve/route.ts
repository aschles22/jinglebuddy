import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { approveDevicePairingRequest, previewDevicePairingRequest } from "@/lib/supabase/device-pairing-registry";
import { recordHouseholdSecurityEvent } from "@/lib/supabase/household-notifications";
import { enforceParentStepUpIfRequired, parentStepUpRequiredResponse } from "@/lib/supabase/parent-step-up-policy";
import { readAdultSessionKeyFromCookies } from "@/lib/supabase/session-lifecycle";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;

type ApproveBody = {
  householdId?: unknown;
  requestId?: unknown;
  token?: unknown;
};

/** Parent approves pairing for parent or kid device (same rule). */
export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Pairing is not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(
      NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
    );
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid request body." }, { status: 400 }),
    );
  }
  if (raw.length > MAX_BODY_BYTES) {
    return privateAuthResponse(
      NextResponse.json({ error: "Request body too large." }, { status: 413 }),
    );
  }

  let body: ApproveBody;
  try {
    body = raw.length > 0 ? (JSON.parse(raw) as ApproveBody) : {};
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }),
    );
  }

  if (typeof body.householdId !== "string" || body.householdId.length < 32) {
    return privateAuthResponse(
      NextResponse.json({ error: "householdId is required." }, { status: 400 }),
    );
  }
  if (typeof body.requestId !== "string" || body.requestId.length < 32) {
    return privateAuthResponse(
      NextResponse.json({ error: "requestId is required." }, { status: 400 }),
    );
  }
  if (typeof body.token !== "string" || body.token.length < 16) {
    return privateAuthResponse(
      NextResponse.json({ error: "token is required." }, { status: 400 }),
    );
  }

  try {
    const sessionKey = await readAdultSessionKeyFromCookies();
    if (!sessionKey) {
      return privateAuthResponse(
        NextResponse.json({ error: "Application session required." }, { status: 401 }),
      );
    }

    // Requires this browser to be a trusted parent device, not only signed in.
    const context = await resolveParentPinContext(body.householdId);
    if (!context) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Parent authorization context could not be verified." },
          { status: 403 },
        ),
      );
    }
    if (!(await enforceParentStepUpIfRequired("approveParentDevice", context.householdId, context))) {
      return parentStepUpRequiredResponse();
    }

    const service = createSupabaseServiceRoleClient();
    const preview = await previewDevicePairingRequest(
      service,
      context.userId,
      sessionKey,
      context.householdId,
      body.requestId,
      body.token,
    );
    if (!preview || preview.intendedMode !== "parent") {
      return privateAuthResponse(
        NextResponse.json(
          { error: "This approval path is only for parent devices." },
          { status: 409 },
        ),
      );
    }
    const ok = await approveDevicePairingRequest(
      service,
      context.userId,
      sessionKey,
      context.householdId,
      body.requestId,
      body.token,
    );
    if (!ok) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Pairing could not be approved (expired, invalid, or already used)." },
          { status: 409 },
        ),
      );
    }

    await recordHouseholdSecurityEvent(service, {
      householdId: context.householdId,
      actorUserId: context.userId,
      eventType: "pairing_approved",
      summary: `Parent device pairing approved${preview.displayName ? `: ${preview.displayName}` : ""}.`,
    });
    return privateAuthResponse(NextResponse.json({ approved: true }));
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Pairing approval is temporarily unavailable." }, { status: 503 }),
    );
  }
}
