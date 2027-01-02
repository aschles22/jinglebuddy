import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import {
  readDeviceCredentialFromCookies,
  validateReturningDeviceCredential,
} from "@/lib/supabase/device-credentials";
import { getDevicesServiceClient } from "@/lib/server/devices";

export const dynamic = "force-dynamic";

/**
 * Kid Mode returning-device context (POST).
 *
 * Validation updates last_seen_at and rolling_expires_at, so this is a
 * state-changing operation: POST with strict Origin, not GET.
 */
export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Kid Mode is not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(
      NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
    );
  }

  try {
    const device = await validateReturningDeviceCredential();
    if (device) {
      return privateAuthResponse(
        NextResponse.json({
          deviceId: device.deviceId,
          householdId: device.householdId,
        }),
      );
    }

    const raw = await readDeviceCredentialFromCookies();
    if (raw) {
      const hash = `\\x${createHash("sha256").update(raw, "utf8").digest("hex")}`;
      const { data, error } = await getDevicesServiceClient().rpc(
        "inspect_kid_device_credential_status",
        { p_credential_hash: hash },
      );
      if (error) throw error;
      if (data === "revoked") {
        return privateAuthResponse(
          NextResponse.json(
            {
              disconnected: true,
              error: "This device was disconnected.",
            },
            { status: 401 },
          ),
        );
      }
    }

    return privateAuthResponse(
      NextResponse.json(
        { error: "Device is not linked or credential is invalid." },
        { status: 401 },
      ),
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
