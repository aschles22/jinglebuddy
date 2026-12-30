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

  let email = "";
  try {
    const form = await request.formData();
    email = String(form.get("email") ?? "").trim().toLowerCase();
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Enter a valid email address." }, { status: 400 }));
  }

  if (email.length > 254 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
    return privateAuthResponse(NextResponse.json({ error: "Enter a valid email address." }, { status: 400 }));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: new URL("/auth/callback?next=%2Fauth%2Fcomplete", siteUrl).toString(),
      },
    });
    if (error) {
      return privateAuthResponse(NextResponse.json({ error: "We couldn't send a sign-in link. Please try again later." }, { status: 502 }));
    }
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Sign-in is temporarily unavailable." }, { status: 503 }));
  }

  return privateAuthResponse(NextResponse.redirect(new URL("/auth/check-email", siteUrl), 303));
}
