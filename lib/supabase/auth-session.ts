import type { SupabaseClient, User } from "@supabase/supabase-js";
import { validateAdultSession } from "./session-registry";

/**
 * Resolve the current adult identity from Supabase Auth on the server.
 *
 * getUser() performs a server request and detects revoked sessions; do not
 * replace it with getSession() or treat proxy getClaims() as equivalent.
 *
 * This helper does not enforce the application session registry (inactivity /
 * absolute lifetime). Protected operations must use
 * resolveActiveAdultHouseholdContext or resolveAuthenticatedAdultWithSession.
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

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ResolveHouseholdContextOptions = {
  /**
   * When false, skip application session registry checks.
   * Production protected routes must leave this at the default (true).
   * Unit tests that isolate membership logic may set false.
   */
  requireApplicationSession?: boolean;
  /**
   * Application session key. Production callers should pass the value from the
   * HttpOnly jb_as cookie (read in the route layer). Tests may inject a key.
   * When requireApplicationSession is true and sessionKey is omitted/null,
   * the resolver fails closed.
   */
  sessionKey?: string | null;
};

/**
 * Resolve an adult's active membership in one requested household, enforcing
 * the application session registry when required.
 *
 * householdId is an untrusted resource selector, never authority. The adult
 * identity is obtained from Auth, the application session key is validated
 * against private.adult_sessions (inactivity + absolute lifetime + revocation),
 * and the membership lookup is performed with the caller's cookie-backed client
 * under the household_members RLS policy.
 *
 * Cookie reading is intentionally not performed here so this module stays free
 * of server-only / next/headers imports and remains unit-testable. Route
 * handlers must read the jb_as cookie and pass sessionKey.
 *
 * No service-role credential or client-supplied user ID is accepted.
 * Device credentials never satisfy this resolver.
 */
export async function resolveActiveAdultHouseholdContext(
  supabase: Pick<SupabaseClient, "auth" | "from" | "rpc">,
  requestedHouseholdId: string,
  options: ResolveHouseholdContextOptions = {},
): Promise<ActiveAdultHouseholdContext | null> {
  if (!UUID_PATTERN.test(requestedHouseholdId)) return null;

  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    const user = userData.user;
    if (userError || !user) return null;

    const requireSession = options.requireApplicationSession !== false;
    if (requireSession) {
      const sessionValid = await validateAdultSession(
        supabase,
        options.sessionKey,
        { touch: true },
      );
      if (!sessionValid) return null;
    }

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
    return null;
  }
}
