import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import {
  clearAdultSessionCookie,
  readAdultSessionKeyFromCookies,
} from "@/lib/supabase/session-lifecycle";
import { revokeAdultSession } from "@/lib/supabase/session-registry";

export const dynamic = "force-dynamic";

/**
 * Local sign-out: revoke this browser's application session registry entry,
 * clear the application session cookie, and sign out the local Supabase session.
 * Does not revoke other devices; use POST /api/auth/sign-out-everywhere for that.
 *
 * Fail closed: if a session key is present and registry revocation fails,
 * do not report successful sign-out.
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
    const rawKey = await readAdultSessionKeyFromCookies();
    if (rawKey) {
      const revoked = await revokeAdultSession(supabase, rawKey);
      if (!revoked) {
        return privateAuthResponse(
          NextResponse.json(
            { error: "Unable to revoke application session." },
            { status: 502 },
          ),
        );
      }
    }
    await clearAdultSessionCookie();

    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      return privateAuthResponse(
        NextResponse.json({ error: "Unable to sign out." }, { status: 502 }),
      );
    }
    return privateAuthResponse(NextResponse.redirect(new URL("/sign-in", siteUrl), 303));
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Sign-out is temporarily unavailable." }, { status: 503 }),
    );
  }
}
