import { NextResponse } from "next/server";
import { parseKidModeSubmissionEnvelope } from "@/lib/kid-mode/request-boundary";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import {
  readDeviceCredentialFromCookies,
} from "@/lib/supabase/device-credentials";
import {
  validateKidDeviceCredentialViaServiceStrict,
} from "@/lib/supabase/device-credential-registry";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Submit an assigned mission from a paired Kid Mode device.
 * Parent-mode credentials are rejected.
 *
 * The request supplies only a mission selector. Household authority comes
 * from the HttpOnly device credential; child identity comes from the
 * household-scoped mission row inside the atomic database operation.
 */
export async function POST(request: Request) {
  try {
    const originCheck = checkMutationOrigin(request);
    if (!originCheck.ok) {
      return privateAuthResponse(
        NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
      );
    }

    const envelope = await parseKidModeSubmissionEnvelope(request);
    if (!envelope.ok) {
      return privateAuthResponse(
        NextResponse.json({ error: envelope.error }, { status: envelope.status }),
      );
    }

    const rawCredential = await readDeviceCredentialFromCookies();
    if (!rawCredential) {
      return privateAuthResponse(
        NextResponse.json({ error: "A linked device is required." }, { status: 401 }),
      );
    }

    const service = createSupabaseServiceRoleClient();
    const device = await validateKidDeviceCredentialViaServiceStrict(service, rawCredential);
    if (!device) {
      return privateAuthResponse(
        NextResponse.json({ error: "A linked device is required." }, { status: 401 }),
      );
    }

    const { data: submissionId, error } = await service.rpc("submit_mission_for_device", {
      p_device_id: device.deviceId,
      p_household_id: device.householdId,
      p_mission_id: envelope.missionId,
    });

    if (error?.code === "P0001") {
      return privateAuthResponse(
        NextResponse.json({ error: "This mission is already awaiting review or is complete." }, { status: 409 }),
      );
    }
    if (error?.code === "42501") {
      return privateAuthResponse(
        NextResponse.json({ error: "This mission is not available on this device." }, { status: 403 }),
      );
    }
    if (error || typeof submissionId !== "string") {
      return privateAuthResponse(
        NextResponse.json({ error: "Mission submission is temporarily unavailable." }, { status: 503 }),
      );
    }

    return privateAuthResponse(NextResponse.json({ submitted: true }, { status: 201 }));
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Mission submission is temporarily unavailable." }, { status: 503 }),
    );
  }
}
