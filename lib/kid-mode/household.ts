import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { validateReturningDeviceCredential } from "@/lib/supabase/device-credentials";
import type { KidHouseholdState, KidMission } from "@/lib/kid-mode/types";

export type { KidHouseholdState };

export async function loadKidHouseholdState(): Promise<KidHouseholdState | null> {
  const device = await validateReturningDeviceCredential();
  if (!device) return null;

  const service = createSupabaseServiceRoleClient();
  const [{ data: children, error: childrenError }, { data: missions, error: missionsError }, { data: submissions, error: submissionsError }, { data: ledger, error: ledgerError }] = await Promise.all([
    service.from("child_profiles").select("id, nickname, avatar_key").eq("household_id", device.householdId).order("nickname"),
    service.from("missions").select("id, title, points, assigned_child_id").eq("household_id", device.householdId).not("assigned_child_id", "is", null),
    service.from("mission_submissions").select("mission_id, child_id, status, cycle_number").eq("household_id", device.householdId).order("cycle_number", { ascending: false }),
    service.from("points_ledger").select("child_id, points_awarded").eq("household_id", device.householdId),
  ]);

  if (childrenError || missionsError || submissionsError || ledgerError) {
    throw new Error("Kid Mode household data is unavailable.");
  }

  const latestStatus = new Map<string, KidMission["status"]>();
  for (const submission of submissions ?? []) {
    if (!latestStatus.has(submission.mission_id) && typeof submission.status === "string") {
      latestStatus.set(submission.mission_id, submission.status as KidMission["status"]);
    }
  }

  const pointsByChild = new Map<string, number>();
  let householdPoints = 0;
  for (const row of ledger ?? []) {
    const awarded = typeof row.points_awarded === "number" ? row.points_awarded : 0;
    householdPoints += awarded;
    pointsByChild.set(row.child_id, (pointsByChild.get(row.child_id) ?? 0) + awarded);
  }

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
