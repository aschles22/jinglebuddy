import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { resolveAuthenticatedAdultWithSession } from "@/lib/supabase/session-lifecycle";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";
import { buildHouseholdOptions } from "@/lib/household-options";
import { readDeviceCredentialFromCookies } from "@/lib/supabase/device-credentials";
import { validateParentDeviceCredentialViaServiceStrict } from "@/lib/supabase/device-credential-registry";

export const dynamic = "force-dynamic";

/**
 * Discover the current adult's active household memberships.
 *
 * Identity and application-session validity are derived on the server. The
 * membership query runs through the caller's cookie-backed Supabase client,
 * under the household_members RLS policy. No client-supplied user or household
 * identifier is accepted, and no membership details beyond opaque household
 * selectors are returned.
 *
 * When this browser already holds a valid parent-device credential, the list
 * is scoped to that device's household so the UI cannot offer a membership
 * the paired device cannot operate on.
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

    let households = buildHouseholdOptions(data);
    const rawDeviceCredential = await readDeviceCredentialFromCookies();
    if (rawDeviceCredential) {
      try {
        const service = createSupabaseServiceRoleClient();
        const device = await validateParentDeviceCredentialViaServiceStrict(
          service,
          rawDeviceCredential,
        );
        if (device) {
          households = households.filter(
            (household) => household.householdId === device.householdId,
          );
        }
      } catch {
        // An unverifiable device credential does not grant extra households.
      }
    }

    return privateAuthResponse(
      NextResponse.json({ households }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Household access is temporarily unavailable." }, { status: 503 }),
    );
  }
}
