import { redirect } from "next/navigation";
import { ParentApplication } from "@/components/parent-application";
import { Heading, ParentShell, card } from "@/components/parent-ui";
import { buildHouseholdOptions } from "@/lib/household-options";
import { resolveAuthenticatedAdultWithSession } from "@/lib/supabase/session-lifecycle";
import {
  readDeviceCredentialFromCookies,
} from "@/lib/supabase/device-credentials";
import {
  validateParentDeviceCredentialViaServiceStrict,
} from "@/lib/supabase/device-credential-registry";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDevicesServiceClient } from "@/lib/server/devices";

export const dynamic = "force-dynamic";

export default async function ParentPage() {
  // Without Auth configuration nobody can be signed in. Send visitors to sign-in
  // instead of letting client creation throw.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    redirect("/sign-in?next=%2Fparent");
  }

  const supabase = await createSupabaseServerClient();
  const adult = await resolveAuthenticatedAdultWithSession(supabase);
  if (!adult) redirect("/sign-in?next=%2Fparent");

  const { data, error } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", adult.userId)
    .eq("status", "active");

  if (error || !Array.isArray(data)) {
    return (
      <ParentShell>
        <section className={card}>
          <Heading>Parent home unavailable</Heading>
          <p className="mt-3">We could not verify your active household membership. Please try again.</p>
        </section>
      </ParentShell>
    );
  }

  const households = buildHouseholdOptions(data);
  const householdIds = households.map(({ householdId }) => householdId);

  let pairedHouseholdId: string | null = null;
  let pairedDeviceId: string | null = null;
  const rawDeviceCredential = await readDeviceCredentialFromCookies();
  if (rawDeviceCredential) {
    try {
      const service = getDevicesServiceClient();
      const device = await validateParentDeviceCredentialViaServiceStrict(service, rawDeviceCredential);
      if (device && householdIds.includes(device.householdId)) {
        pairedHouseholdId = device.householdId;
        pairedDeviceId = device.deviceId;
      }
    } catch {
      // Invalid, expired, revoked, or unverifiable device credentials fail closed.
    }
  }

  const visibleHouseholds = pairedHouseholdId
    ? households.filter((household) => household.householdId === pairedHouseholdId)
    : households;

  return (
    <ParentApplication
      households={visibleHouseholds}
      pairedHouseholdId={pairedHouseholdId}
      pairedDeviceId={pairedDeviceId}
    />
  );
}
