import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { validateReturningDeviceCredential } from "@/lib/supabase/device-credentials";
import { householdPointsFromTotals } from "@/lib/household-points";
import type { KidHouseholdState, KidMission } from "@/lib/kid-mode/types";

export type { KidHouseholdState };

export async function loadKidHouseholdState(): Promise<KidHouseholdState | null> {
  const device = await validateReturningDeviceCredential();
  if (!device) return null;

  const service = createSupabaseServiceRoleClient();
  const [
    { data: children, error: childrenError },
    { data: missions, error: missionsError },
    { data: submissions, error: submissionsError },
    { data: totals, error: totalsError },
  ] = await Promise.all([
    service.from("child_profiles").select("id, nickname, avatar_key").eq("household_id", device.householdId).order("nickname"),
    service.from("missions").select("id, title, points, assigned_child_id").eq("household_id", device.householdId).not("assigned_child_id", "is", null),
    service.from("mission_submissions").select("mission_id, child_id, status, cycle_number").eq("household_id", device.householdId).order("cycle_number", { ascending: false }),
    service.rpc("household_points_totals", { p_household_id: device.householdId }),
  ]);

  if (childrenError || missionsError || submissionsError || totalsError) {
    throw new Error("Kid Mode household data is unavailable.");
  }

  const latestStatus = new Map<string, KidMission["status"]>();
  for (const submission of submissions ?? []) {
    if (!latestStatus.has(submission.mission_id) && typeof submission.status === "string") {
      latestStatus.set(submission.mission_id, submission.status as KidMission["status"]);
    }
  }

  const { householdPoints, pointsByChild } = householdPointsFromTotals(totals);

  return {
    householdId: device.householdId,
    deviceId: device.deviceId,
    householdPoints,
    children: (children ?? []).map((child) => ({
      id: child.id,
      nickname: child.nickname,
      avatarKey: child.avatar_key,
      points: pointsByChild.get(child.id) ?? 0,
    })),
    missions: (missions ?? [])
      .filter((mission) => typeof mission.assigned_child_id === "string")
      .map((mission) => ({
        id: mission.id,
        title: mission.title,
        points: mission.points,
        childId: mission.assigned_child_id as string,
        status: latestStatus.get(mission.id) ?? "assigned",
      })),
  };
}
