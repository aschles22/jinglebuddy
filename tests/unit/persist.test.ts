import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPersisted, loadPersisted, savePersisted, type PersistShape } from "../../lib/persist";

// Minimal localStorage stub — vitest runs in the node environment.
class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  clear() { this.map.clear(); }
  getItem(key: string) { return this.map.get(key) ?? null; }
  key(index: number) { return [...this.map.keys()][index] ?? null; }
  removeItem(key: string) { this.map.delete(key); }
  setItem(key: string, value: string) { this.map.set(key, value); }
}

describe("prototype localStorage persistence (ENG-004)", () => {
  let store: MemoryStorage;

  beforeEach(() => {
    store = new MemoryStorage();
    vi.stubGlobal("localStorage", store);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const shape: PersistShape = { missions: [], ledger: [], unlocked: [], unlockedGate: false, savedAt: "2026-12-28T00:00:00.000Z" };

  it("round-trips saved state", () => {
    savePersisted(shape);
    expect(loadPersisted()).toEqual(shape);
  });

  it("returns null when nothing is saved", () => {
    expect(loadPersisted()).toBeNull();
  });

  it("returns null for malformed stored data", () => {
    localStorage.setItem("jinglebuddy.prototype.v1", "{not json");
    expect(loadPersisted()).toBeNull();
  });

  it("returns null for structurally wrong stored data", () => {
    store.setItem("jinglebuddy.prototype.v1", JSON.stringify({ missions: "nope" }));
    expect(loadPersisted()).toBeNull();
  });

  it("clear removes saved state", () => {
    savePersisted(shape);
    clearPersisted();
    expect(loadPersisted()).toBeNull();
  });
});