import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeInternalPath } from "@/lib/supabase/auth-redirect";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import {
  isMagicLinkRateLimitError,
  isPrivacyPreservingMagicLinkError,
} from "@/lib/supabase/magic-link-privacy";

export const dynamic = "force-dynamic";

function checkEmailRedirect(requestOrigin: string) {
  return privateAuthResponse(NextResponse.redirect(new URL("/auth/check-email", requestOrigin), 303));
}

export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Sign-in is not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(NextResponse.json({ error: originCheck.error }, { status: originCheck.status }));
  }
  const requestOrigin = originCheck.origin;

  let email = "";
  let next = "/parent";
  try {
    const form = await request.formData();
    email = String(form.get("email") ?? "").trim().toLowerCase();
    next = safeInternalPath(String(form.get("next") ?? "/parent"));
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
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: callback.toString(),
      },
    });
    if (error && !isPrivacyPreservingMagicLinkError(error) && !isMagicLinkRateLimitError(error)) {
      return privateAuthResponse(
        NextResponse.json({ error: "Sign-in is temporarily unavailable." }, { status: 503 }),
      );
    }
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Sign-in is temporarily unavailable." }, { status: 503 }));
  }

  return checkEmailRedirect(requestOrigin);
}
