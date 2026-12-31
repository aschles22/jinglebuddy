import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { checkReadOrigin } from "@/lib/supabase/request-origin";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  try {
    const originCheck = checkReadOrigin(request, "Notifications are not configured.");
    if (!originCheck.ok) {
      return privateAuthResponse(NextResponse.json({ error: originCheck.error }, { status: originCheck.status }));
    }
    const householdId = new URL(request.url).searchParams.get("householdId") ?? "";
    if (!UUID.test(householdId)) {
      return privateAuthResponse(NextResponse.json({ error: "A valid householdId is required." }, { status: 400 }));
    }
    const context = await resolveParentPinContext(householdId);
    if (!context) {
      return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
    }
    const { data, error } = await context.service.rpc("list_household_notifications", {
      p_user_id: context.userId,
      p_household_id: context.householdId,
    });
    if (error || !Array.isArray(data)) {
      return privateAuthResponse(NextResponse.json({ error: "Notifications are temporarily unavailable." }, { status: 503 }));
    }
    const notifications = data.map((row: Record<string, unknown>) => ({
      notificationId: row.notification_id,
      eventType: row.event_type,
      summary: row.summary,
      occurredAt: row.occurred_at,
      readAt: row.read_at,
    }));
    return privateAuthResponse(NextResponse.json({
      notifications,
      unreadCount: notifications.filter((item) => !item.readAt).length,
    }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Notifications are temporarily unavailable." }, { status: 503 }));
  }
}
