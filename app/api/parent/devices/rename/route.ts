import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveActiveAdultHouseholdContext } from "@/lib/supabase/auth-session";
import { readAdultSessionKeyFromCookies } from "@/lib/supabase/session-lifecycle";
import { createSupabaseServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { renameHouseholdDevice } from "@/lib/supabase/device-pairing-registry";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 2048;
type Body = { householdId?: unknown; deviceId?: unknown; displayName?: unknown };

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
      Object.keys(body).some((key) => key !== "householdId" && key !== "deviceId" && key !== "displayName") ||
      typeof body.householdId !== "string" || body.householdId.length < 32 ||
      typeof body.deviceId !== "string" || body.deviceId.length < 32 ||
      typeof body.displayName !== "string" || body.displayName.trim().length < 1 || body.displayName.length > 80) {
    return privateAuthResponse(NextResponse.json({ error: "Invalid device management request." }, { status: 400 }));
  }
  try {
    const sessionKey = await readAdultSessionKeyFromCookies();
    if (!sessionKey) return privateAuthResponse(NextResponse.json({ error: "Application session required." }, { status: 401 }));
    const supabase = await createSupabaseServerClient();
    const context = await resolveActiveAdultHouseholdContext(supabase, body.householdId, { sessionKey });
    if (!context) return privateAuthResponse(NextResponse.json({ error: "Active household access could not be verified." }, { status: 403 }));
    const service = createSupabaseServiceRoleClient();
    const ok = await renameHouseholdDevice(service, context.userId, sessionKey, context.householdId, body.deviceId, body.displayName);
    if (!ok) return privateAuthResponse(NextResponse.json({ error: "Device management operation was not accepted." }, { status: 409 }));
    return privateAuthResponse(NextResponse.json({ renamed: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Device management is temporarily unavailable." }, { status: 503 }));
  }
}
