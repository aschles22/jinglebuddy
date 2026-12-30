import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { resolveAuthenticatedAdult } from "@/lib/supabase/auth-session";

export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase Auth is not configured. Set the public project URL and publishable key.");
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        // Server Components can read cookies but cannot persist refreshed cookies.
        // Route Handlers can write them; callers that may refresh also return no-store responses.
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, {
              ...options,
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              sameSite: "lax",
              path: "/",
            });
          }
        } catch {
          // Read-only Server Component render. Do not fail rendering; protected
          // operations must still validate with getUser() on each request.
        }
      },
    },
  });
}

export async function getAuthenticatedAdult() {
  const supabase = await createSupabaseServerClient();
  return resolveAuthenticatedAdult(supabase);
}
