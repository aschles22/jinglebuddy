import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Sign-in is not configured." }, { status: 503 }));
  }

  if (request.headers.get("origin") !== siteUrl.origin) {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request origin." }, { status: 403 }));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      return privateAuthResponse(NextResponse.json({ error: "Unable to sign out." }, { status: 502 }));
    }
    return privateAuthResponse(NextResponse.redirect(new URL("/sign-in", siteUrl), 303));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Sign-out is temporarily unavailable." }, { status: 503 }));
  }
}
