import { previewParentPairingRequest } from "@/lib/supabase/pairing-preview";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return previewParentPairingRequest(request, "parent");
}
