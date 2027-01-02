export type KidPairingAction = "request" | "claim";

export function retryKidPairingAction(failedAction: KidPairingAction | null, hasPairing: boolean): KidPairingAction {
  if (failedAction === "request" || failedAction === "claim") return failedAction;
  return hasPairing ? "claim" : "request";
}

export function canRetryKidPairingClaim(action: KidPairingAction, expired: boolean): boolean {
  return action !== "claim" || !expired;
}

export function shouldPresentDisconnectedDevice(disconnected: boolean, hasActivePairing: boolean): boolean {
  return disconnected && !hasActivePairing;
}

const PENDING_PAIRING_KEY = "jb_kid_pairing_pending";

/** Drop any previously persisted pairing secret. Tokens stay in memory only. */
export function clearPendingKidPairing() {
  try {
    window.sessionStorage.removeItem(PENDING_PAIRING_KEY);
  } catch {
    // Ignore blocked storage; the in-memory pairing state is authoritative.
  }
}
