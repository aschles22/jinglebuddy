import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { readAdultSessionKeyFromCookies } from "@/lib/supabase/session-lifecycle";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { cancelDevicePairingRequest } from "@/lib/supabase/device-pairing-registry";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 2048;
type Body = { householdId?: unknown; requestId?: unknown };

export async function POST(request: Request) {
  let siteUrl: URL;
  try { siteUrl = getConfiguredSiteUrl(); } catch {
    return privateAuthResponse(NextResponse.json({ error: "Device management is not configured." }, { status: 503 }));
  }
  if (request.headers.get("origin") !== siteUrl.origin) {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request origin." }, { status: 403 }));
  }
  let raw: string;
  try { raw = await request.text(); } catch {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request body." }, { status: 400 }));
  }
  if (raw.length > MAX_BODY_BYTES) return privateAuthResponse(NextResponse.json({ error: "Request body too large." }, { status: 413 }));
  let body: Body;
  try { body = raw ? JSON.parse(raw) as Body : {}; } catch {
    return privateAuthResponse(NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }));
  }
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => key !== "householdId" && key !== "requestId") ||
      typeof body.householdId !== "string" || body.householdId.length < 32 ||
      typeof body.requestId !== "string" || body.requestId.length < 32) {
    return privateAuthResponse(NextResponse.json({ error: "Invalid device management request." }, { status: 400 }));
  }
  try {
    const sessionKey = await readAdultSessionKeyFromCookies();
    if (!sessionKey) return privateAuthResponse(NextResponse.json({ error: "Application session required." }, { status: 401 }));
    // Requires this browser to be a trusted parent device, not only signed in.
    const context = await resolveParentPinContext(body.householdId);
    if (!context) return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
    const service = createSupabaseServiceRoleClient();
    const ok = await cancelDevicePairingRequest(service, context.userId, sessionKey, context.householdId, body.requestId);
    if (!ok) return privateAuthResponse(NextResponse.json({ error: "Device management operation was not accepted." }, { status: 409 }));
    return privateAuthResponse(NextResponse.json({ cancelled: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Device management is temporarily unavailable." }, { status: 503 }));
  }
}
