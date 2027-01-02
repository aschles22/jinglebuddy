import { afterEach, describe, expect, it, vi } from "vitest";
import { getInstallationId } from "@/lib/client/installation-id";

describe("getInstallationId", () => {
  const store = new Map<string, string>();

  afterEach(() => {
    store.clear();
    vi.unstubAllGlobals();
  });

  function stubBrowser() {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => { store.set(key, value); },
      },
    });
    vi.stubGlobal("crypto", {
      getRandomValues: (bytes: Uint8Array) => {
        bytes.fill(7);
        return bytes;
      },
    });
  }

  it("reuses a saved parent installation id and keeps the storage key", () => {
    stubBrowser();
    store.set("jb_parent_installation_id", "A".repeat(43));
    expect(getInstallationId("jb_parent_installation_id")).toBe("A".repeat(43));
    expect(store.get("jb_kid_installation_id")).toBeUndefined();
  });

  it("generates and stores a kid installation id under the kid key", () => {
    stubBrowser();
    const generated = getInstallationId("jb_kid_installation_id");
    expect(generated).toMatch(/^[A-Za-z0-9_-]{40,64}$/);
    expect(store.get("jb_kid_installation_id")).toBe(generated);
    expect(store.get("jb_parent_installation_id")).toBeUndefined();
  });
});
