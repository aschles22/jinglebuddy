import { getDevExtraOrigins } from "@/lib/dev-origins";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";

const LOCAL_LOOPBACK_ORIGINS = ["http://127.0.0.1:3000", "http://localhost:3000"] as const;

export type OriginCheckFailure = { ok: false; status: 403 | 503; error: string };
export type MutationOriginCheck = { ok: true; origin: string } | OriginCheckFailure;
export type ReadOriginCheck = { ok: true; origin: string | null } | OriginCheckFailure;

/**
 * Browser mutation CSRF policy.
 *
 * Cookie-authenticated POST/PUT/PATCH/DELETE requests must present an Origin
 * header that matches the allowlist. A missing Origin fails closed. Referer is
 * not used as a fallback.
 *
 * Production accepts only NEXT_PUBLIC_SITE_URL. Local development also accepts
 * both loopback names so http://127.0.0.1:3000 and http://localhost:3000 work.
 */
export function getAllowedBrowserOrigins(): string[] {
  const siteUrl = getConfiguredSiteUrl();
  if (process.env.NODE_ENV === "production") return [siteUrl.origin];
  return [...new Set([siteUrl.origin, ...LOCAL_LOOPBACK_ORIGINS, ...getDevExtraOrigins()])];
}

export function checkMutationOrigin(
  request: Request,
  notConfiguredMessage = "Not configured.",
): MutationOriginCheck {
  let allowed: string[];
  try {
    allowed = getAllowedBrowserOrigins();
  } catch {
    return { ok: false, status: 503, error: notConfiguredMessage };
  }

  const origin = request.headers.get("origin");
  if (!origin || !allowed.includes(origin)) {
    return { ok: false, status: 403, error: "Invalid request origin." };
  }
  return { ok: true, origin };
}

/**
 * Same-origin reads may omit Origin (typical for some GET navigations). If an
 * Origin header is present, it must still match the mutation allowlist.
 */
export function checkReadOrigin(
  request: Request,
  notConfiguredMessage = "Not configured.",
): ReadOriginCheck {
  let allowed: string[];
  try {
    allowed = getAllowedBrowserOrigins();
  } catch {
    return { ok: false, status: 503, error: notConfiguredMessage };
  }

  const origin = request.headers.get("origin");
  if (origin && !allowed.includes(origin)) {
    return { ok: false, status: 403, error: "Invalid request origin." };
  }
  return { ok: true, origin };
}
