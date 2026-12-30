const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 1024;

export type ParentPinEnvelope =
  | { ok: true; householdId: string; pin: string }
  | { ok: false; status: number; error: string };

export async function parseParentPinEnvelope(
  request: Request,
): Promise<ParentPinEnvelope> {
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return { ok: false, status: 400, error: "A JSON request body is required." };
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: "Request body is too large." };
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return { ok: false, status: 400, error: "Invalid request body." };
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: "Request body is too large." };
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON request body." };
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 2 ||
    !Object.prototype.hasOwnProperty.call(body, "householdId") ||
    !Object.prototype.hasOwnProperty.call(body, "pin")
  ) {
    return { ok: false, status: 400, error: "Only householdId and pin are accepted." };
  }

  const value = body as Record<string, unknown>;
  if (typeof value.householdId !== "string" || !UUID_PATTERN.test(value.householdId)) {
    return { ok: false, status: 400, error: "A valid householdId is required." };
  }
  if (typeof value.pin !== "string" || !/^\d{6,12}$/.test(value.pin)) {
    return { ok: false, status: 400, error: "PIN must contain 6 to 12 digits." };
  }

  return {
    ok: true,
    householdId: value.householdId.toLowerCase(),
    pin: value.pin,
  };
}
