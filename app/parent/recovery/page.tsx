import { ParentPinRecovery } from "@/components/parent-pin-recovery";

export const dynamic = "force-dynamic";

export default async function ParentPinRecoveryPage({
  searchParams,
}: {
  searchParams: Promise<{ householdId?: string; mode?: string }>;
}) {
  const params = await searchParams;
  return <ParentPinRecovery initialHouseholdId={params.householdId ?? ""} initialMode={params.mode === "approve" ? "approve" : "request"} />;
}
