import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { enforceParentStepUpIfRequired } from "@/lib/supabase/parent-step-up-policy";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request);
  if (!originCheck.ok) {
    return privateAuthResponse(NextResponse.json({ error: originCheck.error }, { status: originCheck.status }));
  }

  let body: { householdId?: string; submissionId?: string; action?: "approve" | "redo" };
  try { body = await request.json(); } catch {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request." }, { status: 400 }));
  }

  const householdId = String(body.householdId ?? "");
  const submissionId = String(body.submissionId ?? "");
  const action = body.action;
  if (!householdId || !submissionId || (action !== "approve" && action !== "redo")) {
    return privateAuthResponse(NextResponse.json({ error: "householdId, submissionId and action (approve|redo) are required." }, { status: 400 }));
  }

  const context = await resolveParentPinContext(householdId);
  if (!context) {
    return privateAuthResponse(NextResponse.json({ error: "Parent authorization context could not be verified." }, { status: 403 }));
  }
  const operation = action === "approve" ? "approveMission" : "redoMission";
  if (!(await enforceParentStepUpIfRequired(operation, context.householdId))) {
    return privateAuthResponse(NextResponse.json({ error: "Parent PIN step-up is required." }, { status: 403 }));
  }

  const service = createSupabaseServiceRoleClient();
  try {
    const { data, error } = await service.rpc("review_mission_submission", {
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_submission_id: submissionId,
      p_action: action,
    });
    if (error?.code === "P0002") {
      return privateAuthResponse(NextResponse.json({ error: "Submission not found or not pending." }, { status: 409 }));
    }
    if (error?.code === "P0001") {
      return privateAuthResponse(NextResponse.json({ error: "Submission not found or not pending." }, { status: 409 }));
    }
    if (error || typeof data !== "string") {
      return privateAuthResponse(NextResponse.json({ error: "Review failed." }, { status: 503 }));
    }
    return privateAuthResponse(NextResponse.json({ ok: true, result: data }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Review failed." }, { status: 503 }));
  }
}
