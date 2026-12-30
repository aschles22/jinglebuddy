import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Poll from a separately paired device; only same-adult requests are returned. */
export async function GET(request: Request) {
  try {
    const householdId = new URL(request.url).searchParams.get("householdId");
    if (!householdId || !UUID.test(householdId)) {
      return privateAuthResponse(NextResponse.json({ error: "A valid householdId is required." }, { status: 400 }));
    }
    const context = await resolveParentPinContext(householdId);
    if (!context) {
      return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
    }

    const service = createSupabaseServiceRoleClient();
    const { data, error } = await service.rpc("list_parent_pin_recovery_requests", {
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_device_id: context.deviceId,
      p_session_key_hash: context.sessionKeyHash,
    });
    if (error || !Array.isArray(data)) {
      return privateAuthResponse(NextResponse.json({ error: "Recovery requests are temporarily unavailable." }, { status: 503 }));
    }
    return privateAuthResponse(NextResponse.json({
      requests: data.map((row: Record<string, unknown>) => ({
        requestId: row.request_id,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        requestingDeviceId: row.requesting_device_id,
        requestingDeviceName: row.requesting_device_name,
      })),
    }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Recovery requests are temporarily unavailable." }, { status: 503 }));
  }
}
