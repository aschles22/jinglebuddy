import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import type { OriginCheckFailure } from "@/lib/supabase/request-origin";

export const PARENT_API_MAX_BODY_BYTES = 4096;

export function parentOriginFailureResponse(originCheck: OriginCheckFailure) {
  return privateAuthResponse(
    NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
  );
}

export async function parseBoundedJsonObject(
  request: Request,
  maxBytes = PARENT_API_MAX_BODY_BYTES,
): Promise<
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; response: ReturnType<typeof privateAuthResponse> }
> {
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return {
      ok: false,
      response: privateAuthResponse(NextResponse.json({ error: "Invalid request." }, { status: 400 })),
    };
  }
  if (raw.length > maxBytes) {
    return {
      ok: false,
      response: privateAuthResponse(NextResponse.json({ error: "Request body too large." }, { status: 413 })),
    };
  }

  let parsed: unknown;
  try {
    parsed = raw.length > 0 ? JSON.parse(raw) : {};
  } catch {
    return {
      ok: false,
      response: privateAuthResponse(NextResponse.json({ error: "Invalid request." }, { status: 400 })),
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      response: privateAuthResponse(NextResponse.json({ error: "Invalid request." }, { status: 400 })),
    };
  }

  return { ok: true, body: parsed as Record<string, unknown> };
}

export async function authorizeParentHousehold(householdId: string): Promise<
  | { context: NonNullable<Awaited<ReturnType<typeof resolveParentPinContext>>>; error?: undefined }
  | { context?: undefined; error: ReturnType<typeof privateAuthResponse> }
> {
  const context = await resolveParentPinContext(householdId);
  if (!context) {
    return {
      error: privateAuthResponse(
        NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }),
      ),
    };
  }
  return { context };
}
