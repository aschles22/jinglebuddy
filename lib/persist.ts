// ENG-004: Save prototype progress on the device (localStorage).
// Prototype-only persistence of FICTIONAL sample data. No real household data.
// This is not production storage: no auth, no encryption, no cross-device sync.

const STORAGE_KEY = "jinglebuddy.prototype.v1";

export type PersistShape = {
  missions: unknown[];
  ledger: unknown[];
  unlocked: unknown[];
  unlockedGate: boolean;
  savedAt: string;
};

export function loadPersisted(): PersistShape | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistShape;
    if (!Array.isArray(parsed.missions) || !Array.isArray(parsed.ledger) || !Array.isArray(parsed.unlocked)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function savePersisted(shape: PersistShape): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(shape));
  } catch {
    // Storage full or unavailable: the prototype simply stays in memory.
  }
}

export function clearPersisted(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore.
  }
}