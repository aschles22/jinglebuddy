import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ACCESS_TOKEN_TARGET_SECONDS } from "../../lib/supabase/session-registry";

/**
 * The one-hour access-token target must be established in local Supabase
 * configuration, not only as a TypeScript constant.
 */
describe("access-token lifetime (local stack)", () => {
  it("TypeScript target is one hour (3600 seconds)", () => {
    expect(ACCESS_TOKEN_TARGET_SECONDS).toBe(3600);
  });

  it("local supabase/config.jsonc enforces auth.jwt_expiry = 3600", () => {
    const raw = readFileSync(resolve(__dirname, "../../supabase/config.jsonc"), "utf8");
    const withoutLineComments = raw.replace(/^\s*\/\/.*$/gm, "");
    const match = withoutLineComments.match(/"jwt_expiry"\s*:\s*(\d+)/);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBe(3600);
    expect(Number(match![1])).toBe(ACCESS_TOKEN_TARGET_SECONDS);
  });
  it("local Auth rotates refresh tokens with a bounded reuse interval", () => {
    const raw = readFileSync(resolve(__dirname, "../../supabase/config.jsonc"), "utf8");
    const withoutLineComments = raw.replace(/^\\s*\\/\\/.*$/gm, "");
    expect(withoutLineComments).toMatch(/"enable_refresh_token_rotation"\\s*:\\s*true/);
    const match = withoutLineComments.match(/"refresh_token_reuse_interval"\\s*:\\s*(\\d+)/);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBe(10);
  });

});