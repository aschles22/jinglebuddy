import "server-only";

import {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";

const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;
const STEP_UP_COOKIE = "jb_parent_stepup";
const STEP_UP_TTL_SECONDS = 5 * 60;

function deriveKey(pin: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      pin,
      salt,
      SCRYPT_KEY_LENGTH,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM },
      (error, key) => {
        if (error) reject(error);
        else resolve(key as Buffer);
      },
    );
  });
}

/**
 * Cloudflare Workers' node:crypto runtime supports scrypt but not native
 * Argon2. Q9 explicitly permits scrypt when Argon2id is impractical.
 * Keep parameters fixed here; never accept KDF parameters from a request.
 */
export async function hashParentPin(pin: string): Promise<string> {
  if (!/^\d{6,12}$/.test(pin)) throw new Error("Invalid parent PIN format.");
  const salt = randomBytes(16);
  const key = await deriveKey(pin, salt);
  return [
    "scrypt",
    "1",
    String(SCRYPT_N),
    String(SCRYPT_R),
    String(SCRYPT_P),
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join("$");
}

export async function verifyParentPin(pin: string, encoded: string): Promise<boolean> {
  if (!/^\d{6,12}$/.test(pin) || typeof encoded !== "string") return false;
  const parts = encoded.split("$");
  if (
    parts.length !== 7 ||
    parts[0] !== "scrypt" ||
    parts[1] !== "1" ||
    parts[2] !== String(SCRYPT_N) ||
    parts[3] !== String(SCRYPT_R) ||
    parts[4] !== String(SCRYPT_P)
  ) return false;

  try {
    const salt = Buffer.from(parts[5], "base64url");
    const expected = Buffer.from(parts[6], "base64url");
    if (salt.length !== 16 || expected.length !== SCRYPT_KEY_LENGTH) return false;
    const actual = await deriveKey(pin, salt);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function generateParentStepUpToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashParentStepUpToken(token: string): string {
  return `\\x${createHash("sha256").update(token, "utf8").digest("hex")}`;
}

export async function readParentStepUpTokenFromCookies(): Promise<string | null> {
  try {
    const store = await cookies();
    return store.get(STEP_UP_COOKIE)?.value ?? null;
  } catch {
    return null;
  }
}

export async function writeParentStepUpCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(STEP_UP_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/parent",
    maxAge: STEP_UP_TTL_SECONDS,
  });
}

export async function clearParentStepUpCookie(): Promise<void> {
  try {
    const store = await cookies();
    store.set(STEP_UP_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/parent",
      maxAge: 0,
    });
  } catch {
    // Read-only render contexts cannot mutate cookies.
  }
}

export const PARENT_STEP_UP_TTL_SECONDS = STEP_UP_TTL_SECONDS;
