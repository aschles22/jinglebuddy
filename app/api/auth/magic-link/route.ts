import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConfiguredSiteUrl, safeInternalPath } from "@/lib/supabase/auth-redirect";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Sign-in is not configured." }, { status: 503 }));
  }

  const requestOrigin = request.headers.get("origin");
  const allowedOrigins = process.env.NODE_ENV === "production"
    ? [siteUrl.origin]
    : [siteUrl.origin, "http://127.0.0.1:3000", "http://localhost:3000"];
  if (!requestOrigin || !allowedOrigins.includes(requestOrigin)) {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request origin." }, { status: 403 }));
  }

  let email = "";
  let next = "/auth/complete";
  try {
    const form = await request.formData();
    email = String(form.get("email") ?? "").trim().toLowerCase();
    next = safeInternalPath(String(form.get("next") ?? "/auth/complete"));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Enter a valid email address." }, { status: 400 }));
  }

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return privateAuthResponse(NextResponse.json({ error: "Enter a valid email address." }, { status: 400 }));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const callback = new URL("/auth/callback", requestOrigin);
    callback.searchParams.set("next", next);
    await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: callback.toString(),
      },
    });
    // Supabase may return an error for an unknown or ineligible address.
    // Keep the response identical to avoid exposing account existence.
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Sign-in is temporarily unavailable." }, { status: 503 }));
  }

  return privateAuthResponse(NextResponse.redirect(new URL("/auth/check-email", requestOrigin), 303));
}
