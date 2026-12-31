import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import {
  clearAdultSessionCookie,
  readAdultSessionKeyFromCookies,
  revokeAllAdultSessions,
} from "@/lib/supabase/session-lifecycle";

export const dynamic = "force-dynamic";

/**
 * Sign-out-everywhere: end every adult application session and Auth session
 * for this account. Device trust is kept. Revocation remains a separate
 * parent action. PIN step-up is not required.
 */
export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Sign-in is not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(
      NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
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
          { error: "Application session required for sign-out-everywhere." },
          { status: 401 },
        ),
      );
    }

    const service = createSupabaseServiceRoleClient();
    const revoked = await revokeAllAdultSessions(service, userData.user.id);
    if (revoked === null) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Unable to revoke application sessions." },
          { status: 502 },
        ),
      );
    }

    await clearAdultSessionCookie();

    const { error: globalError } = await supabase.auth.signOut({ scope: "global" });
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
