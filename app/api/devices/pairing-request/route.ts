import { NextResponse } from "next/server";
import { privateAuthResponse } from "@/lib/supabase/auth-response";
import { checkMutationOrigin } from "@/lib/supabase/request-origin";
import { bindPendingPairingRequestHousehold, createDevicePairingRequest } from "@/lib/supabase/device-pairing-registry";
import { resolveAuthenticatedAdultWithSession } from "@/lib/supabase/session-lifecycle";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDevicesServiceClient } from "@/lib/server/devices";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2048;

type PairingRequestBody = {
  intendedMode?: unknown;
  displayName?: unknown;
  installationId?: unknown;
  householdId?: unknown;
};


/** Unpaired device creates a short-lived pairing request. Token returned once. */
export async function POST(request: Request) {
  const originCheck = checkMutationOrigin(request, "Pairing is not configured.");
  if (!originCheck.ok) {
    return privateAuthResponse(
      NextResponse.json({ error: originCheck.error }, { status: originCheck.status }),
    );
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid request body." }, { status: 400 }),
    );
  }
  if (raw.length > MAX_BODY_BYTES) {
    return privateAuthResponse(
      NextResponse.json({ error: "Request body too large." }, { status: 413 }),
    );
  }

  let body: PairingRequestBody;
  try {
    body = raw.length > 0 ? (JSON.parse(raw) as PairingRequestBody) : {};
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }),
    );
  }

  const intendedMode = body.intendedMode;
  if (typeof body.installationId !== "string" || !/^[A-Za-z0-9_-]{40,64}$/.test(body.installationId)) return privateAuthResponse(NextResponse.json({ error: "A persistent installationId is required." }, { status: 400 }));
  if (intendedMode !== "parent" && intendedMode !== "kid") {
    return privateAuthResponse(
      NextResponse.json(
        { error: "intendedMode must be 'parent' or 'kid'." },
        { status: 400 },
      ),
    );
  }

  let displayName: string | null = null;
  if (body.displayName !== undefined && body.displayName !== null) {
    if (typeof body.displayName !== "string" || body.displayName.length > 80) {
      return privateAuthResponse(
        NextResponse.json({ error: "displayName is invalid." }, { status: 400 }),
      );
    }
    displayName = body.displayName.trim() || null;
  }

  try {
    const service = getDevicesServiceClient();
    const created = await createDevicePairingRequest(service, intendedMode, {
      displayName,
      installationId: body.installationId,
      // Cloudflare overwrites CF-Connecting-IP at its trusted edge. Never
      // derive security identity from caller-controlled X-Forwarded-For.
      rateBucketFingerprint: request.headers.get("cf-connecting-ip") || body.installationId,
    });
    if (!created) {
      return privateAuthResponse(
        NextResponse.json(
          { error: "Unable to create pairing request. Try again shortly." },
          { status: 429 },
        ),
      );
    }

    if (intendedMode === "parent") {
      try {
        const supabase = await createSupabaseServerClient();
        const adult = await resolveAuthenticatedAdultWithSession(supabase);
        if (adult) {
          const { data: memberships } = await supabase
            .from("household_members")
            .select("household_id")
            .eq("user_id", adult.userId)
            .eq("status", "active");
          const householdIds = Array.isArray(memberships)
            ? memberships.map((row) => row.household_id).filter((id): id is string => typeof id === "string")
            : [];
          const requested = typeof body.householdId === "string" ? body.householdId : "";
          const householdId = householdIds.includes(requested)
            ? requested
            : householdIds.length === 1
              ? householdIds[0]
              : "";
          if (householdId) {
            await bindPendingPairingRequestHousehold(service, created.requestId, householdId);
          }
        }
      } catch {
        // Pairing can still complete through the existing approve path.
      }
    }

    return privateAuthResponse(
      NextResponse.json({
        requestId: created.requestId,
        token: created.rawToken,
        expiresAt: created.expiresAt,
        intendedMode,
      }),
    );
  } catch {
    return privateAuthResponse(
      NextResponse.json({ error: "Pairing is temporarily unavailable." }, { status: 503 }),
    );
  }
}
