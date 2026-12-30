import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return NextResponse.json({ error: "Sign-in is not configured." }, { status: 503 });
  }

  if (request.headers.get("origin") !== siteUrl.origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      return NextResponse.json({ error: "Unable to sign out." }, { status: 502 });
    }
    return NextResponse.redirect(new URL("/sign-in", siteUrl), 303);
  } catch {
    return NextResponse.json({ error: "Sign-out is temporarily unavailable." }, { status: 503 });
  }
}
