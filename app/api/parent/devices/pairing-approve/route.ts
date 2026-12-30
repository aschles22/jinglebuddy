import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveActiveAdultHouseholdContext } from "@/lib/supabase/auth-session";
import { approveDevicePairingRequest } from "@/lib/supabase/device-pairing-registry";
import { readAdultSessionKeyFromCookies } from "@/lib/supabase/session-lifecycle";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;

type ApproveBody = {
  householdId?: unknown;
  requestId?: unknown;
  token?: unknown;
};

/** Parent approves pairing for parent or kid device (same rule). */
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

  let body: ApproveBody;
  try {
    body = raw.length > 0 ? (JSON.parse(raw) as ApproveBody) : {};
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
  if (typeof body.requestId !== "string" || body.requestId.length < 32) {
    return privateAuthResponse(
      NextResponse.json({ error: "requestId is required." }, { status: 400 }),
    );
  }
  if (typeof body.token !== "string" || body.token.length < 16) {
    return privateAuthResponse(
      NextResponse.json({ error: "token is required." }, { status: 400 }),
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
    const ok = await approveDevicePairingRequest(
      service,
      context.userId,
      sessionKey,
      context.householdId,
      body.requestId,
      body.token,
    );
    if (!ok) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Pairing could not be approved (expired, invalid, or already used)." },
          { status: 409 },
        ),
      );
    }

    return privateAuthResponse(NextResponse.json({ approved: true }));
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Pairing approval is temporarily unavailable." }, { status: 503 }),
    );
  }
}
