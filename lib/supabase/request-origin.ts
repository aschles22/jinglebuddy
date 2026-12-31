import { getDevExtraOrigins } from "@/lib/dev-origins";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";

const LOCAL_LOOPBACK_ORIGINS = ["http://127.0.0.1:3000", "http://localhost:3000"] as const;

export type OriginCheckFailure = { ok: false; status: 403 | 503; error: string };
export type MutationOriginCheck = { ok: true; origin: string } | OriginCheckFailure;
export type ReadOriginCheck = { ok: true; origin: string | null } | OriginCheckFailure;

function isLocalLoopbackSite(siteUrl: URL): boolean {
  return siteUrl.protocol === "http:"
    && (siteUrl.hostname === "localhost" || siteUrl.hostname === "127.0.0.1");
}

function originFailureMessage(origin: string | null, allowed: string[]): string {
  if (!origin) return "Invalid request origin: missing Origin header.";
  const localHint = allowed.some((value) => value.includes("localhost") || value.includes("127.0.0.1"))
    ? " Local defaults allow http://127.0.0.1:3000 and http://localhost:3000."
    : "";
  return `Invalid request origin: ${origin} is not allowed.${localHint}`;
}

/**
 * Browser mutation CSRF policy.
 *
 * Cookie-authenticated POST/PUT/PATCH/DELETE requests must present an Origin
 * header that matches the allowlist. A missing Origin fails closed. Referer is
 * not used as a fallback.
 *
 * Hosted production accepts only NEXT_PUBLIC_SITE_URL. When the configured site
 * is a local loopback URL, both http://127.0.0.1:3000 and http://localhost:3000
 * are accepted even if NODE_ENV is production, so default local config works
 * for either hostname. Real HTTPS production origins stay strict.
 */
export function getAllowedBrowserOrigins(): string[] {
  const siteUrl = getConfiguredSiteUrl();
  if (process.env.NODE_ENV === "production" && !isLocalLoopbackSite(siteUrl)) {
    return [siteUrl.origin];
  }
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
    return { ok: false, status: 403, error: originFailureMessage(origin, allowed) };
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
    return { ok: false, status: 403, error: originFailureMessage(origin, allowed) };
  }
  return { ok: true, origin };
}
