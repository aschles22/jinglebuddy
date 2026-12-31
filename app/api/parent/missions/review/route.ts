import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let siteUrl: URL;
  try { siteUrl = getConfiguredSiteUrl(); } catch {
    return privateAuthResponse(NextResponse.json({ error: "Not configured." }, { status: 503 }));
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== siteUrl.origin) {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request origin." }, { status: 403 }));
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

  const service = createSupabaseServiceRoleClient();
  try {
    const { data: sub } = await service.from("mission_submissions").select("id, status, mission_id, child_id, points_awarded:missions(points)").eq("id", submissionId).eq("household_id", context.householdId).eq("status", "pending_approval").maybeSingle();
    if (!sub) {
      return privateAuthResponse(NextResponse.json({ error: "Submission not found or not pending." }, { status: 409 }));
    }

    const now = new Date().toISOString();
    if (action === "redo") {
      const { error } = await service.from("mission_submissions").update({ status: "redo_requested", reviewed_at: now, reviewed_by_user_id: context.userId }).eq("id", submissionId);
      if (error) return privateAuthResponse(NextResponse.json({ error: "Could not request redo." }, { status: 503 }));
      return privateAuthResponse(NextResponse.json({ ok: true }));
    }

    // approve
    const points = (sub as { points_awarded?: { points?: number } }).points_awarded?.points;
    if (!points) return privateAuthResponse(NextResponse.json({ error: "Mission points unavailable." }, { status: 503 }));

    const { error: updateError } = await service.from("mission_submissions").update({ status: "approved", reviewed_at: now, reviewed_by_user_id: context.userId }).eq("id", submissionId);
    if (updateError) return privateAuthResponse(NextResponse.json({ error: "Could not approve." }, { status: 503 }));

    const { error: ledgerError } = await service.from("points_ledger").insert({
      household_id: context.householdId,
      child_id: sub.child_id,
      submission_id: submissionId,
      points_awarded: points,
      approved_by_user_id: context.userId,
    });
    if (ledgerError) return privateAuthResponse(NextResponse.json({ error: "Points award failed." }, { status: 503 }));

    return privateAuthResponse(NextResponse.json({ ok: true }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Review failed." }, { status: 503 }));
  }
}
