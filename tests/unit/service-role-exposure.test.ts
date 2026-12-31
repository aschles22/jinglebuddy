import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const SKIP = new Set(["node_modules", ".next", ".git", "coverage"]);

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

describe("service-role credential exposure", () => {
  it("does not publish a NEXT_PUBLIC service-role environment variable", () => {
    const files = walk(root).filter((file) => /\.(ts|tsx|js|mjs|json|md)$/.test(file));
    const offenders = files.filter((file) =>
      /NEXT_PUBLIC_[A-Z0-9_]*SERVICE_ROLE/.test(readFileSync(file, "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("keeps SUPABASE_SERVICE_ROLE_KEY out of client components", () => {
    const files = walk(root).filter((file) => /\.(ts|tsx|js)$/.test(file));
    const offenders = files.filter((file) => {
      const source = readFileSync(file, "utf8");
      if (!/^["']use client["'];?/m.test(source)) return false;
      return source.includes("SUPABASE_SERVICE_ROLE_KEY") || source.includes("createSupabaseServiceRoleClient");
    });
    expect(offenders).toEqual([]);
  });

  it("marks the service-role client as server-only", () => {
    const source = readFileSync(path.join(root, "lib/supabase/server.ts"), "utf8");
    expect(source.startsWith('import "server-only";')).toBe(true);
    expect(source).toContain("process.env.SUPABASE_SERVICE_ROLE_KEY");
  });

  it("keeps Kid Mode client components off Supabase clients and Data API calls", () => {
    const files = walk(path.join(root, "components")).filter((file) => /\.(ts|tsx)$/.test(file));
    const kidFiles = files.filter((file) => /kid-/.test(path.basename(file)));
    const offenders = kidFiles.filter((file) => {
      const source = readFileSync(file, "utf8");
      return /createClient|createBrowserClient|createSupabase|\/rest\/v1|supabase\.co/.test(source);
    });
    expect(offenders).toEqual([]);
  });
});
