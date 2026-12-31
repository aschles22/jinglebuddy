export type PairingLinkMode = "parent" | "kid";

export type PairingLinkPayload = {
  version: 1;
  mode: PairingLinkMode;
  requestId: string;
  token: string;
};

const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;

export function pairingConfirmationCode(requestId: string): string {
  const compact = requestId.replace(/-/g, "").slice(0, 6).toUpperCase();
  return `${compact.slice(0, 3)}-${compact.slice(3, 6)}`;
}

export function buildPairingApprovalUrl(
  origin: string,
  payload: Omit<PairingLinkPayload, "version">,
): string {
  const fragment = new URLSearchParams({
    v: "1",
    m: payload.mode,
    r: payload.requestId,
    t: payload.token,
  });
  return `${origin.replace(/\/$/, "")}/parent/pair#${fragment.toString()}`;
}

export function parsePairingApprovalInput(value: string): PairingLinkPayload | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  let fragment = "";
  try {
    if (trimmed.startsWith("#")) {
      fragment = trimmed.slice(1);
    } else if (trimmed.includes("#")) {
      fragment = trimmed.slice(trimmed.indexOf("#") + 1);
    } else if (trimmed.includes("://") || trimmed.startsWith("/")) {
      const url = new URL(trimmed, "https://jinglebuddy.invalid");
      fragment = url.hash.startsWith("#") ? url.hash.slice(1) : "";
    } else {
      fragment = trimmed;
    }
  } catch {
    return null;
  }

  const params = new URLSearchParams(fragment);
  const version = params.get("v");
  const mode = params.get("m");
  const requestId = params.get("r") ?? "";
  const token = params.get("t") ?? "";
  if (version !== "1") return null;
  if (mode !== "parent" && mode !== "kid") return null;
  if (!REQUEST_ID.test(requestId) || !TOKEN.test(token)) return null;
  return { version: 1, mode, requestId, token };
}

export function stripPairingSecretsFromLocation(): void {
  if (typeof window === "undefined") return;
  const clean = `${window.location.pathname}${window.location.search}`;
  window.history.replaceState(null, "", clean);
}
