import "server-only";

import { cookies } from "next/headers";

/**
 * Server-only device credential cookie binding (Issue #75 Slice 4).
 *
 * Registry logic lives in device-credential-registry.ts (unit-testable).
 * Unit tests should import the registry module, not this file.
 *
 * Issuance writes the opaque credential via writeDeviceCredentialCookie after
 * a successful issueHouseholdDevice call. Pairing UX is deferred (#85).
 */

export {
  type ValidatedDevice,
  type IssuedDevice,
  deviceCredentialCannotAuthorizeAdult,
  generateDeviceCredential,
  hashDeviceCredential,
  issueHouseholdDevice,
  revokeHouseholdDevice,
  validateDeviceCredential,
} from "./device-credential-registry";

export const DEVICE_CREDENTIAL_COOKIE = "jb_device";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  // Absolute device lifetime target is 90 days; cookie maxAge mirrors that.
  maxAge: 90 * 24 * 60 * 60,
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

export async function writeDeviceCredentialCookie(rawCredential: string): Promise<void> {
  const store = await cookies();
  store.set(DEVICE_CREDENTIAL_COOKIE, rawCredential, COOKIE_OPTIONS);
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
