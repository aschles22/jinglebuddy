import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { hashParentPin } from "@/lib/supabase/parent-pin";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { parseParentPinEnvelope } from "@/lib/supabase/parent-pin-request";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const originCheck = checkMutationOrigin(request);
    if (!originCheck.ok) {
      return privateAuthResponse(
        NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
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

    const passwordHash = await hashParentPin(envelope.pin);
    const { data, error } = await context.service.rpc("establish_parent_pin", {
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_device_id: context.deviceId,
      p_session_key_hash: context.sessionKeyHash,
      p_password_hash: passwordHash,
    });

    if (error?.code === "23505") {
      return privateAuthResponse(
        NextResponse.json({ error: "A parent PIN is already configured." }, { status: 409 }),
      );
    }
    if (error?.code === "42501") {
      return privateAuthResponse(
        NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }),
      );
    }
    if (error || typeof data !== "number") {
      return privateAuthResponse(
        NextResponse.json({ error: "PIN setup is temporarily unavailable." }, { status: 503 }),
      );
    }

    return privateAuthResponse(
      NextResponse.json({ configured: true }, { status: 201 }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "PIN setup is temporarily unavailable." }, { status: 503 }),
    );
  }
}
