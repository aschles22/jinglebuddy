import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

/**
 * Devices and pairing domain client. Route handlers must not import the
 * service-role factory directly. See #170 Service-role narrowing.
 */
export function getDevicesServiceClient() {
  return createSupabaseServiceRoleClient();
}
