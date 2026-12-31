import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { sendSecurityEmail } from "@/lib/supabase/security-mailer";

export type HouseholdSecurityEventType =
  | "pairing_requested"
  | "pairing_approved"
  | "device_paired"
  | "device_revoked"
  | "pin_recovery_requested"
  | "pin_recovery_approved"
  | "pin_recovery_completed";

const EMAIL_EVENTS = new Set<HouseholdSecurityEventType>([
  "device_paired",
  "device_revoked",
  "pin_recovery_requested",
  "pin_recovery_approved",
  "pin_recovery_completed",
]);

type ServiceClient = Pick<SupabaseClient, "rpc">;

export async function recordHouseholdSecurityEvent(
  service: ServiceClient,
  input: {
    householdId: string;
    actorUserId?: string | null;
    deviceId?: string | null;
    eventType: HouseholdSecurityEventType;
    summary: string;
  },
): Promise<void> {
  try {
    await service.rpc("record_household_security_event", {
      p_household_id: input.householdId,
      p_actor_user_id: input.actorUserId ?? null,
      p_device_id: input.deviceId ?? null,
      p_event_type: input.eventType,
      p_summary: input.summary,
    });
  } catch {
    // Event recording must not leak secrets or fail the parent operation after
    // the primary mutation already succeeded. Callers still attempt delivery.
  }

  if (!EMAIL_EVENTS.has(input.eventType)) return;
  await emailHouseholdAdults(service, input.householdId, input.eventType, input.summary);
}

async function emailHouseholdAdults(
  service: ServiceClient,
  householdId: string,
  eventType: HouseholdSecurityEventType,
  summary: string,
): Promise<void> {
  try {
    const { data, error } = await service.rpc("list_household_adult_emails", {
      p_household_id: householdId,
    });
    if (error || !Array.isArray(data)) return;

    for (const row of data) {
      const email = row && typeof row === "object" && "email" in row && typeof row.email === "string"
        ? row.email
        : null;
      if (!email) continue;
      await sendSecurityEmail({
        to: email,
        subject: subjectFor(eventType),
        text: `${summary}\n\nThis is a JingleBuddy security notice for your adult account. Pairing tokens, PINs, and device credentials are never included.`,
      });
    }
  } catch {
    // Local mail delivery is best-effort. The durable in-app record remains.
  }
}

function subjectFor(eventType: HouseholdSecurityEventType): string {
  switch (eventType) {
    case "device_paired":
      return "JingleBuddy: a device was paired";
    case "device_revoked":
      return "JingleBuddy: a device was disconnected";
    case "pin_recovery_requested":
      return "JingleBuddy: parent PIN recovery requested";
    case "pin_recovery_approved":
      return "JingleBuddy: parent PIN recovery approved";
    case "pin_recovery_completed":
      return "JingleBuddy: parent PIN recovery completed";
    default:
      return "JingleBuddy security notice";
  }
}
