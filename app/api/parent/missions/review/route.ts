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
  const originCheck = checkMutationOrigin(request);
  if (!originCheck.ok) {
    return parentOriginFailureResponse(originCheck);
  }

  const parsed = await parseBoundedJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body as { householdId?: string; submissionId?: string; action?: "approve" | "redo" };

  const householdId = String(body.householdId ?? "");
  const submissionId = String(body.submissionId ?? "");
  const action = body.action;
  if (!householdId || !submissionId || (action !== "approve" && action !== "redo")) {
    return privateAuthResponse(NextResponse.json({ error: "householdId, submissionId and action (approve|redo) are required." }, { status: 400 }));
  }

  const authorized = await authorizeParentHousehold(householdId);
  if (authorized.error) return authorized.error;
  const { context } = authorized;
  const operation = action === "approve" ? "approveMission" : "redoMission";
  if (!(await enforceParentStepUpIfRequired(operation, context.householdId, context))) {
    return parentStepUpRequiredResponse();
  }

  const service = context.service;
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
