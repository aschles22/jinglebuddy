import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const AUTH_CACHE_HEADERS = ["Cache-Control", "Expires", "Pragma"] as const;

export async function updateSupabaseSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Keep the preview usable without Auth configuration. Auth endpoints perform
  // their own explicit configuration checks and fail closed.
  if (!url || !key) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, cacheHeaders) {
        // Keep the request cookie view in sync so Server Components rendered
        // during this request see the refreshed session.
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        response = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, {
            ...options,
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
          });
        }

        for (const header of AUTH_CACHE_HEADERS) {
          response.headers.set(header, header === "Cache-Control" ? "private, no-store" : "0");
        }
        for (const [header, value] of Object.entries(cacheHeaders)) {
          response.headers.set(header, value);
        }
      },
    },
  });

  // This verifies the cookie-backed JWT and refreshes it when necessary.
  // It is not an authorization gate; protected handlers must still call
  // getUser() and perform their own server-side membership/device checks.
  try {
    await supabase.auth.getClaims();
  } catch {
    // Proxy refresh is best-effort. Protected server operations still fail
    // closed through getUser(); an Auth outage must not turn this proxy into
    // an accidental authorization gate for otherwise public routes.
  }

  return response;
}
