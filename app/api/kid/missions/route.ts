import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { loadKidHouseholdState } from "@/lib/kid-mode/household";
import {
  readDeviceCredentialFromCookies,
} from "@/lib/supabase/device-credentials";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { createHash } from "node:crypto";

export const dynamic = "force-dynamic";

/** Refresh household missions for a paired Kid Mode device. */
export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Kid Mode is not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(
      NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
    );
  }

  try {
    const state = await loadKidHouseholdState();
    if (state) {
      return privateAuthResponse(NextResponse.json(state));
    }

    const raw = await readDeviceCredentialFromCookies();
    if (raw) {
      const hash = `\\x${createHash("sha256").update(raw, "utf8").digest("hex")}`;
      const { data } = await createSupabaseServiceRoleClient().rpc(
        "inspect_kid_device_credential_status",
        { p_credential_hash: hash },
      );
      if (data === "revoked") {
        return privateAuthResponse(
          NextResponse.json({ disconnected: true, error: "This device was disconnected." }, { status: 401 }),
        );
      }
    }

    return privateAuthResponse(
      NextResponse.json({ error: "A linked child device is required." }, { status: 401 }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Kid Mode missions are temporarily unavailable." }, { status: 503 }),
    );
  }
}
