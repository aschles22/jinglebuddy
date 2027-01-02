import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  SERVICE_ROLE_IMPORT_ALLOWLIST,
  SERVICE_ROLE_IMPORT_ALLOWLIST_COUNT,
} from "../../eslint.service-role-allowlist.mjs";

const root = path.resolve(__dirname, "../..");

describe("service-role import allowlist", () => {
  it("does not grow beyond the documented temporary count", () => {
    expect(SERVICE_ROLE_IMPORT_ALLOWLIST_COUNT).toBe(16);
    expect(SERVICE_ROLE_IMPORT_ALLOWLIST.length).toBeLessThanOrEqual(SERVICE_ROLE_IMPORT_ALLOWLIST_COUNT);
    expect(new Set(SERVICE_ROLE_IMPORT_ALLOWLIST).size).toBe(SERVICE_ROLE_IMPORT_ALLOWLIST.length);
  });

  it("lists only files that currently import the service-role client", () => {
    for (const relative of SERVICE_ROLE_IMPORT_ALLOWLIST) {
      const source = readFileSync(path.join(root, relative), "utf8");
      expect(source).toContain("createSupabaseServiceRoleClient");
      expect(relative.startsWith("lib/server/")).toBe(false);
      expect(relative.startsWith("lib/supabase/")).toBe(false);
    }
  });
});
