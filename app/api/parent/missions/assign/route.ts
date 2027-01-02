import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import {
  authorizeParentHousehold,
  parentOriginFailureResponse,
  parseBoundedJsonObject,
} from "@/lib/supabase/parent-api";
import { enforceParentStepUpIfRequired, parentStepUpRequiredResponse } from "@/lib/supabase/parent-step-up-policy";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Missions are not configured.");
  if (!originCheck.ok) {
    return parentOriginFailureResponse(originCheck);
  }

  const parsed = await parseBoundedJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body as { householdId?: string; missionId?: string; childId?: string };

  const householdId = String(body.householdId ?? "");
  const missionId = String(body.missionId ?? "");
  const childId = String(body.childId ?? "");
  if (!householdId || !missionId || !childId) {
    return privateAuthResponse(NextResponse.json({ error: "householdId, missionId and childId are required." }, { status: 400 }));
  }

  const authorized = await authorizeParentHousehold(householdId);
  if (authorized.error) return authorized.error;
  const { context } = authorized;
  if (!(await enforceParentStepUpIfRequired("assignMission", context.householdId, context))) {
    return parentStepUpRequiredResponse();
  }

  const service = context.service;
  try {
    const { data: child, error: childError } = await service.from("child_profiles").select("id").eq("id", childId).eq("household_id", context.householdId).maybeSingle();
    if (childError) {
      return privateAuthResponse(NextResponse.json({ error: "Could not assign mission." }, { status: 503 }));
    }
    if (!child) {
      return privateAuthResponse(NextResponse.json({ error: "Child not found in household." }, { status: 404 }));
    }

    const { data: mission, error } = await service
      .from("missions")
      .update({ assigned_child_id: childId, updated_at: new Date().toISOString() })
      .eq("id", missionId)
      .eq("household_id", context.householdId)
      .select("id")
      .maybeSingle();
    if (error) {
      return privateAuthResponse(NextResponse.json({ error: "Could not assign mission." }, { status: 503 }));
    }
    if (!mission) {
      return privateAuthResponse(NextResponse.json({ error: "Mission not found in household." }, { status: 404 }));
    }
    return privateAuthResponse(NextResponse.json({ ok: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Could not assign mission." }, { status: 503 }));
  }
}
