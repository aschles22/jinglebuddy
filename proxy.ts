import { type NextRequest } from "next/server";
import { updateSupabaseSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSupabaseSession(request);
}

export const config = {
  matcher: [
    "/sign-in",
    "/parent",
    "/parent/:path*",
    "/auth/:path*",
    "/api/auth/:path*",
    "/api/parent/:path*",
    "/api/devices/:path*",
  ],
};
