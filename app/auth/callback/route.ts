import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import {
  safeInternalPath,
  getConfiguredSiteUrl,
  getSafeCallbackOriginFromRequest,
  internalAuthRedirect,
} from "@/lib/supabase/auth-redirect";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";
import {
  registerAdultSession,
  writeAdultSessionCookie,
} from "@/lib/supabase/session-lifecycle";

export const dynamic = "force-dynamic";

function callbackRedirect(path: string) {
  return privateAuthResponse(internalAuthRedirect(path));
}

/**
 * Auth callback: exchange the magic-link code, prove identity via getUser(),
 * then register an application session through the service-role-only path.
 * Authenticated clients cannot call register_adult_session; a refreshable JWT
 * therefore cannot reset the 7-day application-session lifetime.
 */
export async function GET(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Sign-in is not configured." }, { status: 503 }),
    );
  }

  const requestUrl = new URL(request.url);
  const callbackOrigin = getSafeCallbackOriginFromRequest(request);
  if (!callbackOrigin) {
    return privateAuthResponse(
      NextResponse.redirect(new URL("/sign-in?error=link-invalid", siteUrl), 303),
    );
  }

  const code = requestUrl.searchParams.get("code");
  if (!code) {
    return callbackRedirect("/sign-in?error=link-invalid");
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return callbackRedirect("/sign-in?error=link-invalid");
    }

    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user) {
      await supabase.auth.signOut({ scope: "local" });
      return callbackRedirect("/sign-in?error=link-invalid");
    }

    // Trusted registration: service role only. Identity proven above.
    const service = createSupabaseServiceRoleClient();
    const sessionKey = await registerAdultSession(service, data.user.id);
    if (!sessionKey) {
      await supabase.auth.signOut({ scope: "local" });
      return callbackRedirect("/sign-in?error=unavailable");
    }
    await writeAdultSessionCookie(sessionKey);

    const next = safeInternalPath(requestUrl.searchParams.get("next"));
    return callbackRedirect(next);
  } catch {
    return callbackRedirect("/sign-in?error=unavailable");
  }
}
