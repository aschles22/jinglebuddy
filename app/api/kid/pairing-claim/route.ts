import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import {
  claimDevicePairingRequest,
  revokeDeviceAfterFailedClaim,
} from "@/lib/supabase/device-pairing-registry";
import { writeDeviceCredentialCookie } from "@/lib/supabase/device-credentials";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2048;

type ClaimBody = { token?: unknown };

/** Claims a Kid Mode pairing request only; parent-mode tokens are never installed. */
export async function POST(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Kid Mode pairing is not configured." }, { status: 503 }),
    );
  }

  if (request.headers.get("origin") !== siteUrl.origin) {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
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

  let body: ClaimBody;
  try {
    body = raw.length > 0 ? (JSON.parse(raw) as ClaimBody) : {};
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }),
    );
  }

  if (
    Object.keys(body).some((key) => key !== "token") ||
    typeof body.token !== "string" ||
    body.token.length < 16 ||
    body.token.length > 128
  ) {
    return privateAuthResponse(
      NextResponse.json({ error: "A valid pairing token is required." }, { status: 400 }),
    );
  }

  try {
    const service = createSupabaseServiceRoleClient();
    const claimed = await claimDevicePairingRequest(service, body.token);
    if (!claimed) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Pairing is not approved, expired, or already claimed." },
          { status: 409 },
        ),
      );
    }

    if (claimed.intendedMode !== "kid") {
      const revoked = await revokeDeviceAfterFailedClaim(service, claimed.deviceId);
      if (!revoked) {
        return privateAuthResponse(
          NextResponse.json({ error: "Pairing could not be completed safely." }, { status: 503 }),
        );
      }
      return privateAuthResponse(
        NextResponse.json({ error: "This pairing request is not for Kid Mode." }, { status: 409 }),
      );
    }

    try {
      await writeDeviceCredentialCookie(claimed.rawCredential);
    } catch {
      const revoked = await revokeDeviceAfterFailedClaim(service, claimed.deviceId);
      if (!revoked) {
        return privateAuthResponse(
          NextResponse.json({ error: "Pairing could not be completed safely." }, { status: 503 }),
        );
      }
      return privateAuthResponse(
        NextResponse.json({ error: "Device credential could not be saved." }, { status: 503 }),
      );
    }

    return privateAuthResponse(
      NextResponse.json({
        paired: true,
        deviceId: claimed.deviceId,
        intendedMode: "kid",
      }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Kid Mode pairing claim is temporarily unavailable." }, { status: 503 }),
    );
  }
}
