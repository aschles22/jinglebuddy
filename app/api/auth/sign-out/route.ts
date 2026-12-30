import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import {
  clearAdultSessionCookie,
  readAdultSessionKeyFromCookies,
  revokeAdultSession,
} from "@/lib/supabase/session-lifecycle";

export const dynamic = "force-dynamic";

/**
 * Current-device sign-out: revoke this application session via service-role,
 * clear the adult cookie, local Auth sign-out. Device credentials remain.
 * Fails closed if registry revoke fails.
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

    const sessionKey = await readAdultSessionKeyFromCookies();
    if (!sessionKey) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Application session required for sign-out." },
          { status: 401 },
        ),
      );
    }

    const service = createSupabaseServiceRoleClient();
    const revoked = await revokeAdultSession(service, userData.user.id, sessionKey);
    if (!revoked) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Unable to revoke application session." },
          { status: 502 },
        ),
      );
    }

    await clearAdultSessionCookie();

    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Application session was revoked, but Auth sign-out failed." },
          { status: 502 },
        ),
      );
    }

    return privateAuthResponse(NextResponse.json({ ok: true }));
  } catch {
    return privateAuthResponse(
      NextResponse.json(
        { error: "Sign-out is temporarily unavailable." },
        { status: 503 },
      ),
    );
  }
}
