import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

const RECOVERY_COOKIE = "jb_parent_pin_recovery";
const RECOVERY_COOKIE_TTL_SECONDS = 15 * 60;

export function generateParentPinRecoveryToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashParentPinRecoveryToken(token: string): string {
  return `\\x${createHash("sha256").update(token, "utf8").digest("hex")}`;
}

export async function readParentPinRecoveryToken(): Promise<string | null> {
  try {
    const store = await cookies();
    return store.get(RECOVERY_COOKIE)?.value ?? null;
  } catch {
    return null;
  }
}

export async function writeParentPinRecoveryCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(RECOVERY_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/parent/pin/recovery",
    maxAge: RECOVERY_COOKIE_TTL_SECONDS,
  });
}

export async function clearParentPinRecoveryCookie(): Promise<void> {
  try {
    const store = await cookies();
    store.set(RECOVERY_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/parent/pin/recovery",
      maxAge: 0,
    });
  } catch {
    // Read-only render contexts cannot mutate cookies.
  }
}
