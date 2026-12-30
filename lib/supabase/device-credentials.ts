import "server-only";

import { cookies } from "next/headers";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import {
  type ValidatedDevice,
  validateKidDeviceCredentialViaService,
} from "./device-credential-registry";

/**
 * Server-only device credential cookie binding (Issue #75 Slice 4).
 *
 * Kid Mode validation path: readDeviceCredentialFromCookies +
 * validateReturningDeviceCredential (service_role RPC, no client grants).
 * Wired by GET /api/kid/device-context.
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
  validateDeviceCredentialViaService,
  validateKidDeviceCredentialViaService,
  revokeAllHouseholdDevicesForCaller,
} from "./device-credential-registry";

export const DEVICE_CREDENTIAL_COOKIE = "jb_device";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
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

/**
 * Server-mediated path for returning Kid Mode devices.
 * Reads the HttpOnly device cookie and validates via service_role-only RPC.
 * Does not grant Kid Mode direct database or RPC access.
 */
export async function validateReturningDeviceCredential(): Promise<ValidatedDevice | null> {
  const raw = await readDeviceCredentialFromCookies();
  if (!raw) return null;

  try {
    const service = createSupabaseServiceRoleClient();
    return await validateKidDeviceCredentialViaService(service, raw);
  } catch {
    return null;
  }
}
