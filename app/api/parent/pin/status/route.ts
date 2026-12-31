import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Report whether the signed-in adult already has a parent PIN.
 * Returns only a boolean; never the verifier or any PIN material.
 */
export async function GET(request: Request) {
  try {
    const siteUrl = getConfiguredSiteUrl();
    const origin = request.headers.get("origin");
    if (origin && origin !== siteUrl.origin) {
      return privateAuthResponse(
        NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
      );
    }

    const householdId = new URL(request.url).searchParams.get("householdId") ?? "";
    if (!UUID.test(householdId)) {
      return privateAuthResponse(
        NextResponse.json({ error: "A valid householdId is required." }, { status: 400 }),
      );
    }

    const context = await resolveParentPinContext(householdId);
    if (!context) {
      return privateAuthResponse(
        NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }),
      );
    }

    const { data, error } = await context.service.rpc("get_parent_pin_hash", {
      p_user_id: context.userId,
    });
    if (error) {
      return privateAuthResponse(
        NextResponse.json({ error: "PIN status is temporarily unavailable." }, { status: 503 }),
      );
    }

    return privateAuthResponse(
      NextResponse.json({ configured: typeof data === "string" && data.length > 0 }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "PIN status is temporarily unavailable." }, { status: 503 }),
    );
  }
}
