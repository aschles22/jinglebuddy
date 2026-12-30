import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { validateReturningDeviceCredential } from "@/lib/supabase/device-credentials";

export const dynamic = "force-dynamic";

/**
 * Kid Mode returning-device context (POST).
 *
 * Validation updates last_seen_at and rolling_expires_at, so this is a
 * state-changing operation: POST with strict Origin, not GET.
 */
export async function POST(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Kid Mode is not configured." }, { status: 503 }),
    );
  }

  if (request.headers.get("origin") !== siteUrl.origin) {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
    );
  }

  try {
    const device = await validateReturningDeviceCredential();
    if (!device) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Device is not linked or credential is invalid." },
          { status: 401 },
        ),
      );
    }

    return privateAuthResponse(
      NextResponse.json({
        deviceId: device.deviceId,
        householdId: device.householdId,
      }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json(
        { error: "Device context is temporarily unavailable." },
        { status: 503 },
      ),
    );
  }
}
