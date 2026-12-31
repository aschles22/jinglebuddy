import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { enforceParentStepUpIfRequired } from "@/lib/supabase/parent-step-up-policy";
import { checkMutationOrigin, checkReadOrigin } from "@/lib/supabase/request-origin";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function guard(request: Request, mutation: boolean) {
  const originCheck = mutation
    ? checkMutationOrigin(request, "Missions are not configured.")
    : checkReadOrigin(request, "Missions are not configured.");
  if (!originCheck.ok) {
    return { error: privateAuthResponse(NextResponse.json({ error: originCheck.error }, { status: originCheck.status })) };
  }
  const householdId = new URL(request.url).searchParams.get("householdId") ?? "";
  if (!householdId || householdId.length < 32) {
    return { error: privateAuthResponse(NextResponse.json({ error: "householdId is required." }, { status: 400 })) };
  }
  const context = await resolveParentPinContext(householdId);
  if (!context) {
    return { error: privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 })) };
  }
  return { context, service: createSupabaseServiceRoleClient() };
}

export async function GET(request: Request) {
  const guarded = await guard(request, false);
  if ("error" in guarded) return guarded.error;
  const { context, service } = guarded;

  try {
    const { data: missions, error: missionsError } = await service
      .from("missions")
      .select("id, title, note, points, assigned_child_id, created_at, updated_at")
      .eq("household_id", context.householdId)
      .order("created_at", { ascending: false });

    const { data: children, error: childrenError } = await service
      .from("child_profiles")
      .select("id, nickname")
      .eq("household_id", context.householdId)
      .order("nickname");

    const { data: submissions, error: submissionsError } = await service
      .from("mission_submissions")
      .select("id, mission_id, child_id, status, submitted_at, cycle_number")
      .eq("household_id", context.householdId)
      .order("submitted_at", { ascending: false });

    const { data: ledger, error: ledgerError } = await service
      .from("points_ledger")
      .select("submission_id, child_id, points_awarded")
      .eq("household_id", context.householdId);

    if (missionsError || childrenError || submissionsError || ledgerError) {
      return privateAuthResponse(NextResponse.json({ error: "Missions temporarily unavailable." }, { status: 503 }));
    }

    const awards = ledger ?? [];
    const householdPoints = awards.reduce((sum, row) => (
      sum + (typeof row.points_awarded === "number" ? row.points_awarded : 0)
    ), 0);

    return privateAuthResponse(NextResponse.json({
      householdId: context.householdId,
      children: children ?? [],
      missions: missions ?? [],
      submissions: submissions ?? [],
      awards,
      householdPoints,
    }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Missions temporarily unavailable." }, { status: 503 }));
  }
}

export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Missions are not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(NextResponse.json({ error: originCheck.error }, { status: originCheck.status }));
  }

  let body: { householdId?: string; title?: string; note?: string; points?: number };
  try {
    body = await request.json();
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request." }, { status: 400 }));
  }

  const householdId = String(body.householdId ?? "");
  if (!householdId || householdId.length < 32) {
    return privateAuthResponse(NextResponse.json({ error: "householdId is required." }, { status: 400 }));
  }

  const context = await resolveParentPinContext(householdId);
  if (!context) {
    return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
  }
  if (!(await enforceParentStepUpIfRequired("createMission", context.householdId))) {
    return privateAuthResponse(NextResponse.json({ error: "Parent PIN step-up is required." }, { status: 403 }));
  }
  const service = createSupabaseServiceRoleClient();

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
