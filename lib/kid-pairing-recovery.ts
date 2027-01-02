export type KidPairingAction = "request" | "claim";

export function retryKidPairingAction(failedAction: KidPairingAction | null, hasPairing: boolean): KidPairingAction {
  if (failedAction === "request" || failedAction === "claim") return failedAction;
  return hasPairing ? "claim" : "request";
}

export function canRetryKidPairingClaim(action: KidPairingAction, expired: boolean): boolean {
  return action !== "claim" || !expired;
}

export function rememberPendingKidPairing(value: { requestId: string; token: string; expiresAt: string }) {
  try {
    window.sessionStorage.setItem("jb_kid_pairing_pending", JSON.stringify(value));
  } catch {
    // Pairing still works if the browser blocks session storage.
  }
}

export function clearPendingKidPairing() {
  try {
    window.sessionStorage.removeItem("jb_kid_pairing_pending");
  } catch {
    // Ignore blocked storage; the in-memory pairing state is authoritative.
  }
}

export function readPendingKidPairing(): { requestId: string; token: string; expiresAt: string } | null {
  try {
    const saved = window.sessionStorage.getItem("jb_kid_pairing_pending");
    if (!saved) return null;
    const parsed = JSON.parse(saved) as { requestId?: string; token?: string; expiresAt?: string };
    if (parsed.requestId && parsed.token && parsed.expiresAt && Date.parse(parsed.expiresAt) > Date.now()) {
      return { requestId: parsed.requestId, token: parsed.token, expiresAt: parsed.expiresAt };
    }
    clearPendingKidPairing();
    return null;
  } catch {
    clearPendingKidPairing();
    return null;
  }
}
