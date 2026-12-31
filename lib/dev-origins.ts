/**
 * Optional local-only extra browser origins for phone/LAN/tunnel QR testing.
 * Production ignores this value. Defaults stay loopback-only.
 */
export function getDevExtraOrigins(): string[] {
  if (process.env.NODE_ENV === "production") return [];
  const raw = process.env.JINGLEBUDDY_DEV_EXTRA_ORIGINS ?? "";
  return raw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .flatMap((value) => {
      try {
        const url = new URL(value);
        if (url.username || url.password || url.search || url.hash) return [];
        if (url.pathname !== "/" && url.pathname !== "") return [];
        return [url.origin];
      } catch {
        return [];
      }
    });
}

export function getDevExtraHostnames(): string[] {
  return getDevExtraOrigins().flatMap((origin) => {
    try {
      return [new URL(origin).hostname];
    } catch {
      return [];
    }
  });
}
