import { NextResponse } from "next/server";
import { privateAuthResponse } from "../../../../lib/supabase/auth-response";
import { resolveActiveAdultHouseholdContext } from "../../../../lib/supabase/auth-session";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";
import { readAdultSessionKeyFromCookies } from "../../../../lib/supabase/session-lifecycle";

export const dynamic = "force-dynamic";

/**
 * Confirm that the current server-authenticated adult has active membership
 * in the requested household. The household ID is only an untrusted selector.
 *
 * This endpoint deliberately returns no profile, membership, or household
 * details. It is a narrow authorization-context read, not a general data API.
 * Application session registry (inactivity + absolute lifetime) is enforced.
 */
export async function GET(request: Request) {
  const householdId = new URL(request.url).searchParams.get("householdId");
  if (!householdId) {
    return privateAuthResponse(
      NextResponse.json({ error: "A householdId is required." }, { status: 400 }),
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const sessionKey = await readAdultSessionKeyFromCookies();
    const context = await resolveActiveAdultHouseholdContext(supabase, householdId, {
      sessionKey,
    });

    if (!context) {
      return privateAuthResponse(
        NextResponse.json({ error: "Active household access could not be verified." }, { status: 403 }),
      );
    }

    return privateAuthResponse(
      NextResponse.json({ authorized: true, householdId: context.householdId }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Household access is temporarily unavailable." }, { status: 503 }),
    );
  }
}
