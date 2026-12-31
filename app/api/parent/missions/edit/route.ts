import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { enforceParentStepUpIfRequired } from "@/lib/supabase/parent-step-up-policy";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Missions are not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(NextResponse.json({ error: originCheck.error }, { status: originCheck.status }));
  }

  let body: { householdId?: string; missionId?: string; title?: string; note?: string; points?: number };
  try {
    body = await request.json();
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request." }, { status: 400 }));
  }

  const householdId = String(body.householdId ?? "");
  const missionId = String(body.missionId ?? "");
  const title = String(body.title ?? "").trim();
  const note = String(body.note ?? "").trim() || null;
  const points = Number(body.points);
  if (!householdId || !missionId || !title || title.length > 120 || !Number.isInteger(points) || points < 1 || points > 100) {
    return privateAuthResponse(NextResponse.json({ error: "Mission title and points (1–100) are required." }, { status: 400 }));
  }

  const context = await resolveParentPinContext(householdId);
  if (!context) {
    return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
  }
  if (!(await enforceParentStepUpIfRequired("editMission", context.householdId))) {
    return privateAuthResponse(NextResponse.json({ error: "Parent PIN step-up is required." }, { status: 403 }));
  }

  try {
    const service = createSupabaseServiceRoleClient();
    const { data, error } = await service
      .from("missions")
      .update({ title, note, points, updated_at: new Date().toISOString() })
      .eq("id", missionId)
      .eq("household_id", context.householdId)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      return privateAuthResponse(NextResponse.json({ error: "Could not update mission." }, { status: 404 }));
    }
    return privateAuthResponse(NextResponse.json({ ok: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Could not update mission." }, { status: 503 }));
  }
}
