import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const files = [
  "app/api/devices/pairing-claim/route.ts",
  "app/api/devices/pairing-request/route.ts",
  "app/api/kid/device-context/route.ts",
  "app/api/kid/pairing-claim/route.ts",
  "app/api/kid/pairing-request/route.ts",
  "app/api/parent/devices/kid-pairing-approve/route.ts",
  "app/api/parent/devices/pairing-approve/route.ts",
  "app/api/parent/devices/pairing-cancel/route.ts",
  "app/api/parent/devices/rename/route.ts",
  "app/api/parent/devices/revoke/route.ts",
  "app/api/parent/devices/route.ts",
  "app/kid/page.tsx",
  "app/parent/page.tsx",
];

describe("devices and pairing service-role boundary", () => {
  it("keeps privileged device queries behind lib/server/devices", () => {
    for (const relative of files) {
      const source = readFileSync(path.join(root, relative), "utf8");
      expect(source).toContain("getDevicesServiceClient");
      expect(source).not.toContain("createSupabaseServiceRoleClient");
    }
    const domain = readFileSync(path.join(root, "lib/server/devices.ts"), "utf8");
    expect(domain).toContain("createSupabaseServiceRoleClient");
  });
});
