import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { createDevicePairingRequest } from "@/lib/supabase/device-pairing-registry";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2048;
const INSTALLATION_ID_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

type KidPairingRequestBody = {
  installationId?: unknown;
  displayName?: unknown;
};

/**
 * Creates a Kid Mode pairing request.
 *
 * The mode is fixed server-side: this endpoint intentionally does not accept
 * intendedMode, householdId, childId, or any adult/device authority selector.
 */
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

  let body: KidPairingRequestBody;
  try {
    body = raw.length > 0 ? (JSON.parse(raw) as KidPairingRequestBody) : {};
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }),
    );
  }

  if (
    Object.keys(body).some((key) => key !== "installationId" && key !== "displayName")
  ) {
    return privateAuthResponse(
      NextResponse.json({ error: "Unexpected pairing request field." }, { status: 400 }),
    );
  }

  if (
    typeof body.installationId !== "string" ||
    !INSTALLATION_ID_PATTERN.test(body.installationId)
  ) {
    return privateAuthResponse(
      NextResponse.json({ error: "A persistent installationId is required." }, { status: 400 }),
    );
  }

  let displayName: string | null = null;
  if (body.displayName !== undefined && body.displayName !== null) {
    if (typeof body.displayName !== "string" || body.displayName.length > 80) {
      return privateAuthResponse(
        NextResponse.json({ error: "displayName is invalid." }, { status: 400 }),
      );
    }
    displayName = body.displayName.trim() || null;
  }

  try {
    const created = await createDevicePairingRequest(
      createSupabaseServiceRoleClient(),
      "kid",
      {
        displayName,
        installationId: body.installationId,
        // Cloudflare overwrites this at the trusted edge. Never trust
        // caller-controlled X-Forwarded-For or X-Real-IP headers.
        rateBucketFingerprint: request.headers.get("cf-connecting-ip") || body.installationId,
      },
    );

    if (!created) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Unable to create pairing request. Try again shortly." },
          { status: 429 },
        ),
      );
    }

    return privateAuthResponse(
      NextResponse.json({
        requestId: created.requestId,
        token: created.rawToken,
        expiresAt: created.expiresAt,
        intendedMode: "kid",
      }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Kid Mode pairing is temporarily unavailable." }, { status: 503 }),
    );
  }
}
