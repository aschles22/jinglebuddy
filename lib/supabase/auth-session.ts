import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Resolve the current adult identity from Supabase Auth on the server.
 *
 * getUser() performs a server request and detects revoked sessions; do not
 * replace it with getSession() or treat proxy getClaims() as equivalent.
 */
export async function resolveAuthenticatedAdult(
  supabase: Pick<SupabaseClient, "auth">,
): Promise<User | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}


export type ActiveAdultHouseholdContext = {
  userId: string;
  householdId: string;
  membershipId: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Resolve an adult's active membership in one requested household.
 *
 * householdId is an untrusted resource selector, never authority. The adult
 * identity is obtained from Auth, and the membership lookup is performed with
 * the caller's cookie-backed client under the household_members RLS policy.
 * No service-role credential or client-supplied user ID is accepted.
 */
export async function resolveActiveAdultHouseholdContext(
  supabase: Pick<SupabaseClient, "auth" | "from">,
  requestedHouseholdId: string,
): Promise<ActiveAdultHouseholdContext | null> {
  if (!UUID_PATTERN.test(requestedHouseholdId)) return null;

  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    const user = userData.user;
    if (userError || !user) return null;

    const householdId = requestedHouseholdId.toLowerCase();
    const { data: membership, error: membershipError } = await supabase
      .from("household_members")
      .select("id, household_id, user_id")
      .eq("household_id", householdId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (
      membershipError ||
      !membership ||
      membership.user_id !== user.id ||
      membership.household_id !== householdId ||
      typeof membership.id !== "string"
    ) {
      return null;
    }

    return {
      userId: user.id,
      householdId: membership.household_id,
      membershipId: membership.id,
    };
  } catch {
    // Missing, expired, revoked, inconsistent, or unverifiable context fails closed.
    return null;
  }
}
