const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 1024;

export type ParentPinEnvelope =
  | { ok: true; householdId: string; pin: string }
  | { ok: false; status: number; error: string };

async function readBoundedBody(request: Request): Promise<string | null> {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export async function parseParentPinEnvelope(
  request: Request,
): Promise<ParentPinEnvelope> {
  const contentType = request.headers.get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return { ok: false, status: 400, error: "A JSON request body is required." };
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return { ok: false, status: 400, error: "Invalid content length." };
    }
    if (Number(contentLength) > MAX_BODY_BYTES) {
      return { ok: false, status: 413, error: "Request body is too large." };
    }
  }

  const raw = await readBoundedBody(request);
  if (raw === null) {
    return { ok: false, status: 413, error: "Request body is too large or invalid." };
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
