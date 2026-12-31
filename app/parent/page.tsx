import { redirect } from "next/navigation";
import { ParentApplication } from "@/components/parent-application";
import { buildHouseholdOptions } from "@/lib/household-options";
import { resolveAuthenticatedAdultWithSession } from "@/lib/supabase/session-lifecycle";
import {
  readDeviceCredentialFromCookies,
} from "@/lib/supabase/device-credentials";
import {
  validateParentDeviceCredentialViaServiceStrict,
} from "@/lib/supabase/device-credential-registry";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/lib/supabase/server";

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
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-12 text-landing-ink">
        <h1 className="text-3xl font-semibold text-landing-pine">Parent home unavailable</h1>
        <p className="mt-3">We could not verify your active household membership. Please try again.</p>
      </main>
    );
  }

  const households = buildHouseholdOptions(data);
  const householdIds = households.map(({ householdId }) => householdId);

  let pairedHouseholdId: string | null = null;
  let pairedDeviceId: string | null = null;
  const rawDeviceCredential = await readDeviceCredentialFromCookies();
  if (rawDeviceCredential) {
    try {
      const service = createSupabaseServiceRoleClient();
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
