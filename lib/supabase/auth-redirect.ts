import { getDevExtraOrigins } from "@/lib/dev-origins";

const DEFAULT_AFTER_SIGN_IN = "/parent";

export function safeInternalPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) {
    return DEFAULT_AFTER_SIGN_IN;
  }

  try {
    const parsed = new URL(value, "https://jinglebuddy.invalid");
    if (parsed.origin !== "https://jinglebuddy.invalid") return DEFAULT_AFTER_SIGN_IN;
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return DEFAULT_AFTER_SIGN_IN;
  }
}

export function getConfiguredSiteUrl(): URL {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) throw new Error("NEXT_PUBLIC_SITE_URL must be configured for Supabase Auth callbacks.");

  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be a clean site origin.");
  }
  const loopbackHttp = url.protocol === "http:"
    && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:" && !loopbackHttp) {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS in production.");
  }
  if (url.pathname !== "/" && url.pathname !== "") {
    throw new Error("NEXT_PUBLIC_SITE_URL must not include a path.");
  }
  return url;
}

/**
 * Allowlist a candidate origin for post-auth redirects. Local development
 * deliberately supports both loopback names; hosted environments accept only
 * the configured site origin.
 */
export function getSafeCallbackOrigin(requestUrl: URL): URL | null {
  const siteUrl = getConfiguredSiteUrl();
  const localLoopbackSite = siteUrl.protocol === "http:"
    && (siteUrl.hostname === "localhost" || siteUrl.hostname === "127.0.0.1");
  const allowedOrigins = process.env.NODE_ENV === "production" && !localLoopbackSite
    ? [siteUrl.origin]
    : [siteUrl.origin, "http://127.0.0.1:3000", "http://localhost:3000", ...getDevExtraOrigins()];
  return allowedOrigins.includes(requestUrl.origin) ? new URL(requestUrl.origin) : null;
}

const HOST_HEADER_PATTERN = /^(?:\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::\d{1,5})?$/i;

/**
 * Next.js `request.url` can report the hostname the process was started with
 * (`localhost`) even when the browser used `127.0.0.1`. Auth cookies are host-
 * only, so the callback must authorize and finish on the browser Host header.
 */
export function getSafeCallbackOriginFromRequest(request: Request): URL | null {
  const host = request.headers.get("host")?.trim() ?? "";
  if (!HOST_HEADER_PATTERN.test(host)) return null;

  try {
    const siteUrl = getConfiguredSiteUrl();
    const localLoopbackSite = siteUrl.protocol === "http:"
      && (siteUrl.hostname === "localhost" || siteUrl.hostname === "127.0.0.1");
    if (process.env.NODE_ENV === "production" && !localLoopbackSite) {
      return getSafeCallbackOrigin(new URL(`https://${host}`));
    }

    // Local HTTPS tunnels are allowlisted explicitly. Prefer that HTTPS origin
    // for the matching Host; keep loopback callbacks on http.
    const httpsOrigin = getSafeCallbackOrigin(new URL(`https://${host}`));
    if (httpsOrigin) return httpsOrigin;
    return getSafeCallbackOrigin(new URL(`http://${host}`));
  } catch {
    return null;
  }
}

/** Keep post-auth redirects on the browser's current host. */
export function internalAuthRedirect(path: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: safeInternalPath(path) },
  });
}
