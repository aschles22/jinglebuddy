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

function diagnosticCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string" && error.code) {
    return error.code;
  }
  return "unknown";
}

function logSecurityDiagnostic(eventType: string, code: string) {
  console.error("household security event diagnostic", { eventType, code });
}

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
    const { error } = await service.rpc("record_household_security_event", {
      p_household_id: input.householdId,
      p_actor_user_id: input.actorUserId ?? null,
      p_device_id: input.deviceId ?? null,
      p_event_type: input.eventType,
      p_summary: input.summary,
    });
    if (error) {
      logSecurityDiagnostic(input.eventType, diagnosticCode(error));
    }
  } catch (cause) {
    // Event recording must not leak secrets or fail the parent operation after
    // the primary mutation already succeeded. Callers still attempt delivery.
    logSecurityDiagnostic(input.eventType, diagnosticCode(cause));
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
    if (error || !Array.isArray(data)) {
      logSecurityDiagnostic(eventType, diagnosticCode(error ?? { code: "invalid_email_list" }));
      return;
    }

    const deliveries = data.flatMap((row) => {
      const email = row && typeof row === "object" && "email" in row && typeof row.email === "string"
        ? row.email
        : null;
      if (!email) return [];
      return [sendSecurityEmail({
        to: email,
        subject: subjectFor(eventType),
        text: `${summary}\n\nThis is a JingleBuddy security notice for your adult account. Pairing tokens, PINs, and device credentials are never included.`,
      })];
    });

    const results = await Promise.allSettled(deliveries);
    for (const result of results) {
      if (result.status === "rejected") {
        logSecurityDiagnostic(eventType, diagnosticCode(result.reason));
      } else if (result.value !== true) {
        logSecurityDiagnostic(eventType, "email_delivery_failed");
      }
    }
  } catch (cause) {
    // Local mail delivery is best-effort. The durable in-app record remains.
    logSecurityDiagnostic(eventType, diagnosticCode(cause));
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
