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

  let body: { householdId?: string; missionId?: string; childId?: string };
  try { body = await request.json(); } catch {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request." }, { status: 400 }));
  }

  const householdId = String(body.householdId ?? "");
  const missionId = String(body.missionId ?? "");
  const childId = String(body.childId ?? "");
  if (!householdId || !missionId || !childId) {
    return privateAuthResponse(NextResponse.json({ error: "householdId, missionId and childId are required." }, { status: 400 }));
  }

  const context = await resolveParentPinContext(householdId);
  if (!context) {
    return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
  }
  if (!(await enforceParentStepUpIfRequired("assignMission", context.householdId))) {
    return privateAuthResponse(NextResponse.json({ error: "Parent PIN step-up is required." }, { status: 403 }));
  }

  const service = createSupabaseServiceRoleClient();
  try {
    const { data: child } = await service.from("child_profiles").select("id").eq("id", childId).eq("household_id", context.householdId).maybeSingle();
    if (!child) {
      return privateAuthResponse(NextResponse.json({ error: "Child not found in household." }, { status: 400 }));
    }

    const { error } = await service.from("missions").update({ assigned_child_id: childId, updated_at: new Date().toISOString() }).eq("id", missionId).eq("household_id", context.householdId);
    if (error) {
      return privateAuthResponse(NextResponse.json({ error: "Could not assign mission." }, { status: 503 }));
    }
    return privateAuthResponse(NextResponse.json({ ok: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Could not assign mission." }, { status: 503 }));
  }
}
