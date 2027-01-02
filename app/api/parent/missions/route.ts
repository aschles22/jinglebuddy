import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { householdPointsFromTotals, PARENT_AWARDS_HISTORY_LIMIT } from "@/lib/household-points";
import {
  authorizeParentHousehold,
  parentOriginFailureResponse,
  parseBoundedJsonObject,
} from "@/lib/supabase/parent-api";
import { enforceParentStepUpIfRequired, parentStepUpRequiredResponse } from "@/lib/supabase/parent-step-up-policy";
import { checkMutationOrigin, checkReadOrigin } from "@/lib/supabase/request-origin";

export const dynamic = "force-dynamic";

async function guard(request: Request, mutation: boolean) {
  const originCheck = mutation
    ? checkMutationOrigin(request, "Missions are not configured.")
    : checkReadOrigin(request, "Missions are not configured.");
  if (!originCheck.ok) {
    return { error: parentOriginFailureResponse(originCheck) };
  }
  const householdId = new URL(request.url).searchParams.get("householdId") ?? "";
  if (!householdId || householdId.length < 32) {
    return { error: privateAuthResponse(NextResponse.json({ error: "householdId is required." }, { status: 400 })) };
  }
  const authorized = await authorizeParentHousehold(householdId);
  if (authorized.error) return { error: authorized.error };
  return { context: authorized.context, service: authorized.context.service };
}

export async function GET(request: Request) {
  const guarded = await guard(request, false);
  if (guarded.error) return guarded.error;
  const { context, service } = guarded;

  try {
    const [
      { data: missions, error: missionsError },
      { data: children, error: childrenError },
      { data: submissions, error: submissionsError },
      { data: awards, error: awardsError },
      { data: totals, error: totalsError },
    ] = await Promise.all([
      service
        .from("missions")
        .select("id, title, note, points, assigned_child_id, created_at, updated_at")
        .eq("household_id", context.householdId)
        .order("created_at", { ascending: false }),
      service
        .from("child_profiles")
        .select("id, nickname")
        .eq("household_id", context.householdId)
        .order("nickname"),
      service
        .from("mission_submissions")
        .select("id, mission_id, child_id, status, submitted_at, cycle_number")
        .eq("household_id", context.householdId)
        .order("submitted_at", { ascending: false }),
      service
        .from("points_ledger")
        .select("submission_id, child_id, points_awarded")
        .eq("household_id", context.householdId)
        .order("approved_at", { ascending: false })
        .limit(PARENT_AWARDS_HISTORY_LIMIT),
      service.rpc("household_points_totals", { p_household_id: context.householdId }),
    ]);

    if (missionsError || childrenError || submissionsError || awardsError || totalsError) {
      return privateAuthResponse(NextResponse.json({ error: "Missions temporarily unavailable." }, { status: 503 }));
    }

    const { householdPoints } = householdPointsFromTotals(totals);

    return privateAuthResponse(NextResponse.json({
      householdId: context.householdId,
      children: children ?? [],
      missions: missions ?? [],
      submissions: submissions ?? [],
      awards: awards ?? [],
      householdPoints,
    }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Missions temporarily unavailable." }, { status: 503 }));
  }
}

export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Missions are not configured.");
  if (!originCheck.ok) {
    return parentOriginFailureResponse(originCheck);
  }

  const parsed = await parseBoundedJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body as { householdId?: string; title?: string; note?: string; points?: number };

  const householdId = String(body.householdId ?? "");
  if (!householdId || householdId.length < 32) {
    return privateAuthResponse(NextResponse.json({ error: "householdId is required." }, { status: 400 }));
  }

  const authorized = await authorizeParentHousehold(householdId);
  if (authorized.error) return authorized.error;
  const { context } = authorized;
  if (!(await enforceParentStepUpIfRequired("createMission", context.householdId, context))) {
    return parentStepUpRequiredResponse();
  }
  const service = context.service;

  const title = String(body.title ?? "").trim();
  const note = String(body.note ?? "").trim() || null;
  const points = Number(body.points);
  if (!title || title.length > 120 || !Number.isInteger(points) || points < 1 || points > 100) {
    return privateAuthResponse(NextResponse.json({ error: "Title and points (1–100) are required." }, { status: 400 }));
  }

  try {
    const { data, error } = await service
      .from("missions")
      .insert({
        household_id: context.householdId,
        created_by_user_id: context.userId,
        title,
        note,
        points,
      })
      .select("id")
      .single();

    if (error || !data) {
      return privateAuthResponse(NextResponse.json({ error: "Could not create mission." }, { status: 503 }));
    }
    return privateAuthResponse(NextResponse.json({ id: data.id }, { status: 201 }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Could not create mission." }, { status: 503 }));
  }
}
