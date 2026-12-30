const DEFAULT_AFTER_SIGN_IN = "/auth/complete";

export function safeInternalPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\\\") || /[\\u0000-\\u001f\\u007f]/.test(value)) {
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
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS in production.");
  }
  if (url.pathname !== "/" && url.pathname !== "") {
    throw new Error("NEXT_PUBLIC_SITE_URL must not include a path.");
  }
  return url;
}
