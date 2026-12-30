import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  readAdultSessionKeyFromCookies,
  validateAdultSession,
} from "@/lib/supabase/session-lifecycle";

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

/**
 * Resolve an adult's active membership in one requested household, enforcing
 * the application session registry when an rpc-capable client is supplied.
 *
 * householdId is an untrusted resource selector, never authority. The adult
 * identity is obtained from Auth, the application session key is validated
 * against private.adult_sessions (inactivity + absolute lifetime + revocation),
 * and the membership lookup is performed with the caller's cookie-backed client
 * under the household_members RLS policy.
 *
 * No service-role credential or client-supplied user ID is accepted.
 * Device credentials never satisfy this resolver.
 */
export async function resolveActiveAdultHouseholdContext(
  supabase: Pick<SupabaseClient, "auth" | "from"> &
    Partial<Pick<SupabaseClient, "rpc">>,
  requestedHouseholdId: string,
  options: {
    requireApplicationSession?: boolean;
    sessionKey?: string | null;
  } = {},
): Promise<ActiveAdultHouseholdContext | null> {
  if (!UUID_PATTERN.test(requestedHouseholdId)) return null;

  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    const user = userData.user;
    if (userError || !user) return null;

    const requireSession = options.requireApplicationSession !== false;
    if (requireSession) {
      if (typeof supabase.rpc !== "function") {
        return null;
      }
      const rawKey =
        options.sessionKey !== undefined
          ? options.sessionKey
          : await readAdultSessionKeyFromCookies();
      // The runtime guard above proves rpc is present. Narrow to the concrete
      // Supabase RPC signature because Partial<Pick<...>> otherwise preserves
      // an optional method type that is incompatible with validateAdultSession.
      const rpcClient = supabase as Pick<SupabaseClient, "rpc">;
      const sessionValid = await validateAdultSession(rpcClient, rawKey, {
        touch: true,
      });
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
