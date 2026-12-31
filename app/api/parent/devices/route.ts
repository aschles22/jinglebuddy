import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkReadOrigin } from "@/lib/supabase/request-origin";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { listHouseholdDevices, listHouseholdPairingRequests } from "@/lib/supabase/device-pairing-registry";
import { readAdultSessionKeyFromCookies } from "@/lib/supabase/session-lifecycle";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Household device inventory (no credential material). */
export async function GET(request: Request) {
  const originCheck = checkReadOrigin(request, "Device inventory is not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(
      NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
    );
  }

  const householdId = new URL(request.url).searchParams.get("householdId");
  if (!householdId || householdId.length < 32) {
    return privateAuthResponse(
      NextResponse.json({ error: "householdId is required." }, { status: 400 }),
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
    const context = await resolveParentPinContext(householdId);
    if (!context) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Parent authorization context could not be verified." },
          { status: 403 },
        ),
      );
    }

    const service = createSupabaseServiceRoleClient();
    const devices = await listHouseholdDevices(
      service,
      context.userId,
      sessionKey,
      context.householdId,
    );
    const pendingRequests = await listHouseholdPairingRequests(
      service,
      context.userId,
      sessionKey,
      context.householdId,
    );
    if (devices === null || pendingRequests === null) {
      return privateAuthResponse(
        NextResponse.json({ error: "Device inventory is temporarily unavailable." }, { status: 503 }),
      );
    }

    return privateAuthResponse(
      NextResponse.json({
        householdId: context.householdId,
        pendingRequests: pendingRequests.map((request) => ({
          requestId: request.requestId,
          displayName: request.displayName,
          intendedMode: request.intendedMode,
          expiresAt: request.expiresAt,
          status: request.status,
        })),
        devices: devices.map((d) => ({
          deviceId: d.deviceId,
          displayName: d.displayName,
          intendedMode: d.intendedMode,
          createdAt: d.createdAt,
          lastSeenAt: d.lastSeenAt,
          rollingExpiresAt: d.rollingExpiresAt,
          absoluteExpiresAt: d.absoluteExpiresAt,
          revoked: d.revokedAt !== null,
          pairedByUserId: d.pairedByUserId,
        })),
      }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Device inventory is temporarily unavailable." }, { status: 503 }),
    );
  }
}
