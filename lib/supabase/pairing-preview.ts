import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { previewDevicePairingRequest } from "@/lib/supabase/device-pairing-registry";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { readAdultSessionKeyFromCookies } from "@/lib/supabase/session-lifecycle";

export async function previewParentPairingRequest(
  request: Request,
  expectedMode: "parent" | "kid",
) {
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
    const preview = await previewDevicePairingRequest(
      context.service,
      context.userId,
      sessionKey,
      context.householdId,
      body.requestId,
      body.token,
    );
    if (!preview) {
      return privateAuthResponse(NextResponse.json({ error: "Pairing request could not be verified." }, { status: 404 }));
    }
    if (preview.intendedMode !== expectedMode) {
      const error = expectedMode === "kid"
        ? "This approval path is only for child devices."
        : "This approval path is only for parent devices.";
      return privateAuthResponse(NextResponse.json({ error }, { status: 409 }));
    }
    return privateAuthResponse(NextResponse.json({
      requestId: preview.requestId,
      displayName: preview.displayName,
      intendedMode: preview.intendedMode,
      expiresAt: preview.expiresAt,
      status: preview.status,
      householdId: context.householdId,
    }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Pairing preview is temporarily unavailable." }, { status: 503 }));
  }
}
