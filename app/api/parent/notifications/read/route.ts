import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Notifications are not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(NextResponse.json({ error: originCheck.error }, { status: originCheck.status }));
  }

  let body: { householdId?: unknown; notificationId?: unknown };
  try {
    body = await request.json();
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request." }, { status: 400 }));
  }
  if (typeof body.householdId !== "string" || !UUID.test(body.householdId)
    || typeof body.notificationId !== "string" || !UUID.test(body.notificationId)) {
    return privateAuthResponse(NextResponse.json({ error: "Valid householdId and notificationId are required." }, { status: 400 }));
  }

  try {
    const context = await resolveParentPinContext(body.householdId);
    if (!context) {
      return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
    }
    const { data, error } = await context.service.rpc("mark_household_notification_read", {
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_notification_id: body.notificationId,
    });
    if (error || data !== true) {
      return privateAuthResponse(NextResponse.json({ error: "Notification could not be marked read." }, { status: 409 }));
    }
    return privateAuthResponse(NextResponse.json({ read: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Notifications are temporarily unavailable." }, { status: 503 }));
  }
}
