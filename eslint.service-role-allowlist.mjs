// Temporary allowlist of files that still import createSupabaseServiceRoleClient
// outside lib/server/** and lib/supabase/**. The list may only shrink.
// Tracking: see #170 Service-role narrowing.
export const SERVICE_ROLE_IMPORT_ALLOWLIST_COUNT = 16;

export const SERVICE_ROLE_IMPORT_ALLOWLIST = [
  "app/api/auth/sign-out-everywhere/route.ts",
  "app/api/auth/sign-out/route.ts",
  "app/api/kid/missions/route.ts",
  "app/api/kid/submissions/route.ts",
  "app/api/parent/households/route.ts",
  "app/api/parent/pin/recovery/approve/route.ts",
  "app/api/parent/pin/recovery/cancel/route.ts",
  "app/api/parent/pin/recovery/complete/route.ts",
  "app/api/parent/pin/recovery/notifications/route.ts",
  "app/api/parent/pin/recovery/request/route.ts",
  "app/api/parent/pin/recovery/requests/route.ts",
  "app/auth/callback/route.ts",
  "lib/kid-mode/household.ts",
  "tests/unit/kid-mode-submissions-route.test.ts",
  "tests/unit/parent-pin-recovery-routes.test.ts",
  "tests/unit/sign-out-routes.test.ts",
];
