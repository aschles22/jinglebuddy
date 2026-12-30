// SQL for the local-only bootstrap. Run only through `docker exec` into the
// local database container. Never place this under supabase/: nothing here may
// be picked up by a migration push or a hosted seed.

export const SEED = Object.freeze({
  email: "parent@jinglebuddy.test", // .test is reserved and can never receive real mail
  householdId: "11111111-1111-4111-8111-111111111111",
  childId: "22222222-2222-4222-8222-222222222222",
  childNickname: "Snowflake",
  avatarKey: "snowflake",
  timeZone: "America/New_York",
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ADULT_ID = `(SELECT id FROM auth.users WHERE email = '${SEED.email}')`;

export const findAdultSql = `SELECT id FROM auth.users WHERE email = '${SEED.email}';`;

export const seedSql = `
BEGIN;
INSERT INTO public.households (id, time_zone)
VALUES ('${SEED.householdId}', '${SEED.timeZone}')
ON CONFLICT (id) DO UPDATE SET time_zone = EXCLUDED.time_zone;

INSERT INTO public.household_members (household_id, user_id)
SELECT '${SEED.householdId}', id FROM auth.users WHERE email = '${SEED.email}'
ON CONFLICT (household_id, user_id) WHERE status = 'active' DO NOTHING;

INSERT INTO public.child_profiles (id, household_id, nickname, avatar_key)
VALUES ('${SEED.childId}', '${SEED.householdId}', '${SEED.childNickname}', '${SEED.avatarKey}')
ON CONFLICT (id) DO UPDATE SET nickname = EXCLUDED.nickname, avatar_key = EXCLUDED.avatar_key;
COMMIT;
`;

/**
 * Approve a pending parent-mode pairing request for the seeded household, only
 * while it has no trusted parent device. No credential is created here: the
 * browser claims it through the ordinary endpoint.
 * Prints the request ID on success and nothing when refused.
 */
export function approveFirstDeviceSql(requestId) {
  if (typeof requestId !== "string" || !UUID.test(requestId)) {
    throw new Error("The pairing request ID must be a UUID.");
  }
  return `
BEGIN;
-- Serialize concurrent runs so only one "first" device can be approved.
DO $$ BEGIN PERFORM 1 FROM public.households WHERE id = '${SEED.householdId}' FOR UPDATE; END $$;

UPDATE private.device_pairing_requests AS r
SET approved_at = now(), approved_by_user_id = ${ADULT_ID}, household_id = '${SEED.householdId}'
WHERE r.id = '${requestId.toLowerCase()}'
  AND r.intended_mode = 'parent'
  AND r.approved_at IS NULL AND r.cancelled_at IS NULL AND r.claimed_at IS NULL
  AND r.expires_at > now()
  AND EXISTS (
    SELECT 1 FROM public.household_members m
    WHERE m.household_id = '${SEED.householdId}' AND m.user_id = ${ADULT_ID} AND m.status = 'active'
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.household_devices d
    WHERE d.household_id = '${SEED.householdId}' AND d.intended_mode = 'parent' AND d.revoked_at IS NULL
      AND d.rolling_expires_at > now() AND d.absolute_expires_at > now()
  )
  AND NOT EXISTS (
    SELECT 1 FROM private.device_pairing_requests p
    WHERE p.household_id = '${SEED.householdId}' AND p.intended_mode = 'parent'
      AND p.approved_at IS NOT NULL AND p.claimed_at IS NULL AND p.cancelled_at IS NULL
      AND p.expires_at > now()
  )
RETURNING r.id;
COMMIT;
`;
}
