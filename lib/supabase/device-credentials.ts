import "server-only";

import { cookies } from "next/headers";

/**
 * Server-only device credential cookie binding (Issue #75 Slice 4).
 *
 * Registry logic lives in device-credential-registry.ts (unit-testable).
 * Unit tests should import the registry module, not this file.
 */

export {
  type ValidatedDevice,
  deviceCredentialCannotAuthorizeAdult,
  generateDeviceCredential,
  hashDeviceCredential,
  revokeHouseholdDevice,
  validateDeviceCredential,
} from "./device-credential-registry";

export const DEVICE_CREDENTIAL_COOKIE = "jb_device";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export async function readDeviceCredentialFromCookies(): Promise<string | null> {
  try {
    const store = await cookies();
    const value = store.get(DEVICE_CREDENTIAL_COOKIE)?.value;
    return value && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export async function clearDeviceCredentialCookie(): Promise<void> {
  try {
    const store = await cookies();
    store.set(DEVICE_CREDENTIAL_COOKIE, "", {
      ...COOKIE_OPTIONS,
      maxAge: 0,
    });
  } catch {
    // Read-only contexts cannot mutate cookies.
  }
}
