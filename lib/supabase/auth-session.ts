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
