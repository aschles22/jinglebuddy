import { checkMutationOrigin } from "@/lib/supabase/request-origin";

/**
 * Parse the untrusted HTTP envelope for a Kid Mode mission submission.
 *
 * This is input validation only. It does not authenticate a device, resolve
 * household/child authority, or authorize a mission operation. A route must
 * additionally validate a server-issued device credential and resolve every
 * resource relationship from trusted database state before doing any work.
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 4096;

export type KidModeSubmissionEnvelope =
  | { ok: true; missionId: string }
  | {
      ok: false;
      status: 400 | 403 | 413 | 415;
      error: string;
    };

export async function parseKidModeSubmissionEnvelope(
  request: Request,
): Promise<KidModeSubmissionEnvelope> {
  if (request.method !== "POST") {
    return { ok: false, status: 400, error: "Invalid request." };
  }

  const originCheck = checkMutationOrigin(request);
  if (!originCheck.ok) {
    return { ok: false, status: originCheck.status === 503 ? 403 : originCheck.status, error: originCheck.error };
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    return { ok: false, status: 415, error: "JSON content is required." };
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: "Request is too large." };
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return { ok: false, status: 400, error: "Invalid request body." };
  }

  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: "Request is too large." };
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON body." };
  }

  if (
    body === null ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !("missionId" in body) ||
    typeof body.missionId !== "string" ||
    !UUID_PATTERN.test(body.missionId)
  ) {
    return { ok: false, status: 400, error: "Invalid mission submission request." };
  }

  return { ok: true, missionId: body.missionId.toLowerCase() };
}
