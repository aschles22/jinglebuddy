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
  const body = parsed.body as { householdId?: string; missionId?: string; title?: string; note?: string; points?: number };

  const householdId = String(body.householdId ?? "");
  const missionId = String(body.missionId ?? "");
  const title = String(body.title ?? "").trim();
  const note = String(body.note ?? "").trim() || null;
  const points = Number(body.points);
  if (!householdId || !missionId || !title || title.length > 120 || !Number.isInteger(points) || points < 1 || points > 100) {
    return privateAuthResponse(NextResponse.json({ error: "Mission title and points (1–100) are required." }, { status: 400 }));
  }

  const authorized = await authorizeParentHousehold(householdId);
  if (authorized.error) return authorized.error;
  const { context } = authorized;
  if (!(await enforceParentStepUpIfRequired("editMission", context.householdId, context))) {
    return parentStepUpRequiredResponse();
  }

  try {
    const service = context.service;
    const { data, error } = await service
      .from("missions")
      .update({ title, note, points, updated_at: new Date().toISOString() })
      .eq("id", missionId)
      .eq("household_id", context.householdId)
      .select("id")
      .maybeSingle();
    if (error) {
      return privateAuthResponse(NextResponse.json({ error: "Could not update mission." }, { status: 503 }));
    }
    if (!data) {
      return privateAuthResponse(NextResponse.json({ error: "Could not update mission." }, { status: 404 }));
    }
    return privateAuthResponse(NextResponse.json({ ok: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Could not update mission." }, { status: 503 }));
  }
}
