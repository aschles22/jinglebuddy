import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import {
  generateParentStepUpToken,
  hashParentStepUpToken,
  PARENT_STEP_UP_TTL_SECONDS,
  verifyParentPin,
  writeParentStepUpCookie,
} from "@/lib/supabase/parent-pin";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { parseParentPinEnvelope } from "@/lib/supabase/parent-pin-request";

export const dynamic = "force-dynamic";

function rateLimitResult(data: unknown): { allowed: boolean; retryAfter: number } | null {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object") return null;
  const value = row as Record<string, unknown>;
  if (typeof value.allowed !== "boolean" || typeof value.retry_after_seconds !== "number") {
    return null;
  }
  return { allowed: value.allowed, retryAfter: Math.max(1, value.retry_after_seconds) };
}

export async function POST(request: Request) {
  try {
    const siteUrl = getConfiguredSiteUrl();
    if (request.headers.get("origin") !== siteUrl.origin) {
      return privateAuthResponse(
        NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
      );
    }

    const envelope = await parseParentPinEnvelope(request);
    if (!envelope.ok) {
      return privateAuthResponse(
        NextResponse.json({ error: envelope.error }, { status: envelope.status }),
      );
    }

    const context = await resolveParentPinContext(envelope.householdId);
    if (!context) {
      return privateAuthResponse(
        NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }),
      );
    }

    const { data: rateData, error: rateError } = await context.service.rpc(
      "reserve_parent_pin_attempt",
      { p_user_id: context.userId, p_device_id: context.deviceId },
    );
    if (rateError) {
      return privateAuthResponse(
        NextResponse.json({ error: "PIN verification is temporarily unavailable." }, { status: 503 }),
      );
    }
    const rate = rateLimitResult(rateData);
    if (!rate) {
      return privateAuthResponse(
        NextResponse.json({ error: "PIN verification is temporarily unavailable." }, { status: 503 }),
      );
    }
    if (!rate.allowed) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "PIN verification is temporarily unavailable. Try again shortly." },
          { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
        ),
      );
    }

    const { data: encodedHash, error: hashError } = await context.service.rpc(
      "get_parent_pin_hash",
      { p_user_id: context.userId },
    );
    if (hashError) {
      return privateAuthResponse(
        NextResponse.json({ error: "PIN verification is temporarily unavailable." }, { status: 503 }),
      );
    }
    if (typeof encodedHash !== "string") {
      return privateAuthResponse(
        NextResponse.json({ error: "A parent PIN has not been configured." }, { status: 409 }),
      );
    }

    const verified = await verifyParentPin(envelope.pin, encodedHash);
    if (!verified) {
      const { error: failureError } = await context.service.rpc(
        "record_parent_pin_failure",
        { p_user_id: context.userId, p_device_id: context.deviceId },
      );
      if (failureError) {
        return privateAuthResponse(
          NextResponse.json({ error: "PIN verification is temporarily unavailable." }, { status: 503 }),
        );
      }
      return privateAuthResponse(
        NextResponse.json({ error: "PIN verification failed." }, { status: 401 }),
      );
    }

    const { error: successError } = await context.service.rpc(
      "record_parent_pin_success",
      { p_user_id: context.userId, p_device_id: context.deviceId },
    );
    if (successError) {
      return privateAuthResponse(
        NextResponse.json({ error: "PIN verification is temporarily unavailable." }, { status: 503 }),
      );
    }

    const token = generateParentStepUpToken();
    const { data: expiresAt, error: stepUpError } = await context.service.rpc(
      "create_parent_step_up",
      {
        p_user_id: context.userId,
        p_household_id: context.householdId,
        p_device_id: context.deviceId,
        p_session_key_hash: context.sessionKeyHash,
        p_token_hash: hashParentStepUpToken(token),
      },
    );
    if (stepUpError || typeof expiresAt !== "string") {
      return privateAuthResponse(
        NextResponse.json({ error: "PIN verification is temporarily unavailable." }, { status: 503 }),
      );
    }

    await writeParentStepUpCookie(token);
    return privateAuthResponse(
      NextResponse.json({
        verified: true,
        expiresInSeconds: PARENT_STEP_UP_TTL_SECONDS,
      }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "PIN verification is temporarily unavailable." }, { status: 503 }),
    );
  }
}
