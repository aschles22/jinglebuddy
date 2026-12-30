import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { createDevicePairingRequest } from "@/lib/supabase/device-pairing-registry";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2048;

type PairingRequestBody = {
  intendedMode?: unknown;
  displayName?: unknown;
  installationId?: unknown;
};


/** Unpaired device creates a short-lived pairing request. Token returned once. */
export async function POST(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Pairing is not configured." }, { status: 503 }),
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

  let body: PairingRequestBody;
  try {
    body = raw.length > 0 ? (JSON.parse(raw) as PairingRequestBody) : {};
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }),
    );
  }

  const intendedMode = body.intendedMode;
  if (typeof body.installationId !== "string" || !/^[A-Za-z0-9_-]{40,64}$/.test(body.installationId)) return privateAuthResponse(NextResponse.json({ error: "A persistent installationId is required." }, { status: 400 }));
  if (intendedMode !== "parent" && intendedMode !== "kid") {
    return privateAuthResponse(
      NextResponse.json(
        { error: "intendedMode must be 'parent' or 'kid'." },
        { status: 400 },
      ),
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
    const service = createSupabaseServiceRoleClient();
    const created = await createDevicePairingRequest(service, intendedMode, {
      displayName,
      installationId: body.installationId,\n      // Cloudflare overwrites CF-Connecting-IP at its trusted edge. Never\n      // derive security identity from caller-controlled X-Forwarded-For.\n      rateBucketFingerprint: request.headers.get(\"cf-connecting-ip\") || body.installationId,
    });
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
        intendedMode,
      }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Pairing is temporarily unavailable." }, { status: 503 }),
    );
  }
}
