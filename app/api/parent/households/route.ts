import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { resolveAuthenticatedAdultWithSession } from "@/lib/supabase/session-lifecycle";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Discover the current adult's active household memberships.
 *
 * Identity and application-session validity are derived on the server. The
 * membership query runs through the caller's cookie-backed Supabase client,
 * under the household_members RLS policy. No client-supplied user or household
 * identifier is accepted, and no membership details beyond opaque household
 * selectors are returned.
 */
export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const adult = await resolveAuthenticatedAdultWithSession(supabase);
    if (!adult) {
      return privateAuthResponse(
        NextResponse.json({ error: "A valid adult sign-in is required." }, { status: 401 }),
      );
    }

    const { data, error } = await supabase
      .from("household_members")
      .select("household_id")
      .eq("user_id", adult.userId)
      .eq("status", "active");

    if (error || !Array.isArray(data)) {
      return privateAuthResponse(
        NextResponse.json({ error: "Household access is temporarily unavailable." }, { status: 503 }),
      );
    }

    const householdIds = [...new Set(
      data
        .map((row) => row?.household_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    )];

    return privateAuthResponse(
      NextResponse.json({ households: householdIds.map((householdId, index) => ({
        householdId,
        label: `Household ${index + 1}`,
      })) }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Household access is temporarily unavailable." }, { status: 503 }),
    );
  }
}
