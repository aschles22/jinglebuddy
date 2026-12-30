import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveActiveAdultHouseholdContext } from "@/lib/supabase/auth-session";
import { listHouseholdDevices } from "@/lib/supabase/device-pairing-registry";
import { readAdultSessionKeyFromCookies } from "@/lib/supabase/session-lifecycle";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Household device inventory (no credential material). */
export async function GET(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Device inventory is not configured." }, { status: 503 }),
    );
  }

  const origin = request.headers.get("origin");
  if (origin && origin !== siteUrl.origin) {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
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

    const supabase = await createSupabaseServerClient();
    const context = await resolveActiveAdultHouseholdContext(supabase, householdId, {
      sessionKey,
    });
    if (!context) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Active household access could not be verified." },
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
    if (devices === null) {
      return privateAuthResponse(
        NextResponse.json({ error: "Device inventory is temporarily unavailable." }, { status: 503 }),
      );
    }

    return privateAuthResponse(
      NextResponse.json({
        householdId: context.householdId,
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
