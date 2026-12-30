import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { validateReturningDeviceCredential } from "@/lib/supabase/device-credentials";

export const dynamic = "force-dynamic";

/**
 * Kid Mode returning-device context.
 *
 * Validates the HttpOnly device credential cookie via the service-role-only
 * server path. Does not grant adult privileges, accept client-supplied device
 * IDs, or expose table/RPC access to Kid Mode.
 *
 * Response is intentionally minimal: verified deviceId + householdId only.
 * Full Kid Mode operations (e.g. mission submission) remain under Issue #85.
 */
export async function GET(request: Request) {
  try {
    const origin = request.headers.get("origin");
    const requestUrl = new URL(request.url);
    // Browser same-origin fetches may omit Origin; allow missing or matching.
    if (origin && origin !== requestUrl.origin) {
      return privateAuthResponse(
        NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
      );
    }

    const device = await validateReturningDeviceCredential();
    if (!device) {
      return privateAuthResponse(
        NextResponse.json({ error: "Device is not linked or credential is invalid." }, { status: 401 }),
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
