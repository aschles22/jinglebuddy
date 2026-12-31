import Link from "next/link";
import { display } from "@/components/fonts";
import { KidDashboard } from "@/components/kid-dashboard";
import { KidPairing } from "@/components/kid-pairing";
import { Frame, Room, Wordmark } from "@/components/room";
import { loadKidHouseholdState } from "@/lib/kid-mode/household";
import {
  readDeviceCredentialFromCookies,
} from "@/lib/supabase/device-credentials";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { createHash } from "node:crypto";

export const dynamic = "force-dynamic";

async function kidDeviceDisconnected(): Promise<boolean> {
  const raw = await readDeviceCredentialFromCookies();
  if (!raw) return false;
  try {
    const hash = `\\x${createHash("sha256").update(raw, "utf8").digest("hex")}`;
    const { data } = await createSupabaseServiceRoleClient().rpc(
      "inspect_kid_device_credential_status",
      { p_credential_hash: hash },
    );
    return data === "revoked";
  } catch {
    return false;
  }
}

export default async function KidMode() {
  let household = null;
  let loadError = "";
  try {
    household = await loadKidHouseholdState();
  } catch {
    loadError = "Kid Mode is temporarily unavailable.";
  }
  const disconnected = household ? false : await kidDeviceDisconnected();

  return (
    <Room>
      <Wordmark />
      <h1 className={`${display.className} bg-landing-cranberry text-landing-cream border-landing-gold relative z-10 mx-auto -mb-4 mt-2 w-fit rounded-lg border-2 px-10 py-1 text-2xl font-semibold uppercase tracking-wide shadow-lg`}>
        ★ Kid Mode ★
      </h1>
      <Frame className="max-w-3xl text-center">
        {loadError ? (
          <p role="alert" className="text-landing-cranberry">{loadError}</p>
        ) : household ? (
          <>
            <KidPairing />
            <KidDashboard initialState={household} />
          </>
        ) : (
          <KidPairing initialDisconnected={disconnected} />
        )}
      </Frame>
      <div className="text-center">
        <Link className="border-landing-ink text-landing-ink relative z-10 -mt-2 inline-block rounded-lg border-2 bg-[#d9a760] px-8 py-3 text-lg font-bold shadow-lg" href="/parent">
          <span aria-hidden="true">🔑 </span>Grown-ups
        </Link>
      </div>
    </Room>
  );
}
