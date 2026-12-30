import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveActiveAdultHouseholdContext } from "@/lib/supabase/auth-session";
import { revokeHouseholdDevice } from "@/lib/supabase/device-credentials";
import { readAdultSessionKeyFromCookies } from "@/lib/supabase/session-lifecycle";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2048;

type RevokeBody = { householdId?: unknown; deviceId?: unknown };

/** Any active household adult may revoke any device in that household. */
export async function POST(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Device revocation is not configured." }, { status: 503 }),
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

  let body: RevokeBody;
  try {
    body = raw.length > 0 ? (JSON.parse(raw) as RevokeBody) : {};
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
  if (typeof body.deviceId !== "string" || body.deviceId.length < 32) {
    return privateAuthResponse(
      NextResponse.json({ error: "deviceId is required." }, { status: 400 }),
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
    const context = await resolveActiveAdultHouseholdContext(supabase, body.householdId, {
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
    const ok = await revokeHouseholdDevice(
      service,
      context.userId,
      body.deviceId,
      sessionKey,
    );
    if (!ok) {
      return privateAuthResponse(
        NextResponse.json({ error: "Device could not be revoked." }, { status: 409 }),
      );
    }

    return privateAuthResponse(NextResponse.json({ revoked: true, deviceId: body.deviceId }));
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Device revocation is temporarily unavailable." }, { status: 503 }),
    );
  }
}
