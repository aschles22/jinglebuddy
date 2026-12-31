import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function guard(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return { error: privateAuthResponse(NextResponse.json({ error: "Not configured." }, { status: 503 })) };
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== siteUrl.origin) {
    return { error: privateAuthResponse(NextResponse.json({ error: "Invalid request origin." }, { status: 403 })) };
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
  const guarded = await guard(request);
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

    if (missionsError || childrenError) {
      return privateAuthResponse(NextResponse.json({ error: "Missions temporarily unavailable." }, { status: 503 }));
    }

    return privateAuthResponse(NextResponse.json({
      householdId: context.householdId,
      children: children ?? [],
      missions: missions ?? [],
    }));
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Missions temporarily unavailable." }, { status: 503 }));
  }
}

export async function POST(request: Request) {
  let siteUrl: URL;
  try {
    siteUrl = getConfiguredSiteUrl();
  } catch {
    return privateAuthResponse(NextResponse.json({ error: "Not configured." }, { status: 503 }));
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== siteUrl.origin) {
    return privateAuthResponse(NextResponse.json({ error: "Invalid request origin." }, { status: 403 }));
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
