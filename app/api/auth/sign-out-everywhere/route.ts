import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import {
  clearAdultSessionCookie,
  readAdultSessionKeyFromCookies,
  revokeAllAdultSessions,
} from "@/lib/supabase/session-lifecycle";
import {
  clearDeviceCredentialCookie,
  revokeAllHouseholdDevicesForCaller,
} from "@/lib/supabase/device-credentials";

export const dynamic = "force-dynamic";

/**
 * Sign-out-everywhere: revoke every application session and every household
 * device credential for households the adult belongs to, clear cookies, and
 * attempt a global Supabase Auth sign-out.
 *
 * Limitations: already-issued access JWTs may remain valid until natural expiry
 * (~1 hour). Application registry and device credential checks fail closed
 * immediately after revocation.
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

    // Revoke device credentials while the application session is still valid.
    let devicesRevoked = 0;
    if (sessionKey) {
      const deviceResult = await revokeAllHouseholdDevicesForCaller(
        supabase,
        sessionKey,
      );
      if (deviceResult === null) {
        return privateAuthResponse(
          NextResponse.json(
            { error: "Unable to revoke household device credentials." },
            { status: 502 },
          ),
        );
      }
      devicesRevoked = deviceResult;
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
    await clearDeviceCredentialCookie();

    const { error: globalError } = await supabase.auth.signOut({
      scope: "global",
    });
    if (globalError) {
      return privateAuthResponse(
        NextResponse.json(
          {
            error:
              "Application sessions and device credentials were revoked, but global Auth sign-out failed.",
            applicationSessionsRevoked: revoked,
            devicesRevoked,
          },
          { status: 502 },
        ),
      );
    }

    return privateAuthResponse(
      NextResponse.json({
        ok: true,
        applicationSessionsRevoked: revoked,
        devicesRevoked,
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
