import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import {
  clearAdultSessionCookie,
  revokeAllAdultSessions,
} from "@/lib/supabase/session-lifecycle";

export const dynamic = "force-dynamic";

/**
 * Sign-out-everywhere: revoke every application session for the current adult
 * and attempt a global Supabase Auth sign-out.
 *
 * Limitations: already-issued access JWTs may remain valid until natural expiry
 * (~1 hour). Application registry checks fail closed immediately after revocation.
 * Device credentials are independent and are not revoked by this endpoint.
 */
export async function POST(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Sign-in is not configured." }, { status: 503 }),
    );
  }

  if (request.headers.get("origin") !== siteUrl.origin) {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
    );
  }

  try {
    const supabase = await createSupabaseServerClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return privateAuthResponse(
        NextResponse.json({ error: "Not authenticated." }, { status: 401 }),
      );
    }

    const revoked = await revokeAllAdultSessions(supabase);
    if (revoked === null) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Unable to revoke application sessions." },
          { status: 502 },
        ),
      );
    }

    await clearAdultSessionCookie();

    const { error: globalError } = await supabase.auth.signOut({
      scope: "global",
    });
    if (globalError) {
      return privateAuthResponse(
        NextResponse.json(
          {
            error: "Application sessions were revoked, but global Auth sign-out failed.",
            applicationSessionsRevoked: revoked,
          },
          { status: 502 },
        ),
      );
    }

    return privateAuthResponse(
      NextResponse.json({
        ok: true,
        applicationSessionsRevoked: revoked,
      }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json(
        { error: "Sign-out-everywhere is temporarily unavailable." },
        { status: 503 },
      ),
    );
  }
}
