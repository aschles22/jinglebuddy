import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { safeInternalPath, getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  registerAdultSession,
  writeAdultSessionCookie,
} from "@/lib/supabase/session-lifecycle";

export const dynamic = "force-dynamic";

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
  const code = requestUrl.searchParams.get("code");
  if (!code) {
    return privateAuthResponse(
      NextResponse.redirect(new URL("/sign-in?error=link-invalid", siteUrl), 303),
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return privateAuthResponse(
        NextResponse.redirect(new URL("/sign-in?error=link-invalid", siteUrl), 303),
      );
    }

    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user) {
      await supabase.auth.signOut({ scope: "local" });
      return privateAuthResponse(
        NextResponse.redirect(new URL("/sign-in?error=link-invalid", siteUrl), 303),
      );
    }

    const sessionKey = await registerAdultSession(supabase);
    if (!sessionKey) {
      await supabase.auth.signOut({ scope: "local" });
      return privateAuthResponse(
        NextResponse.redirect(new URL("/sign-in?error=unavailable", siteUrl), 303),
      );
    }
    await writeAdultSessionCookie(sessionKey);

    const next = safeInternalPath(requestUrl.searchParams.get("next"));
    return privateAuthResponse(NextResponse.redirect(new URL(next, siteUrl), 303));
  } catch {
    return privateAuthResponse(
      NextResponse.redirect(new URL("/sign-in?error=unavailable", siteUrl), 303),
    );
  }
}
