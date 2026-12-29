
-- JingleBuddy initial application schema
-- Local-first implementation. RLS enabled; no client policies or grants.
-- Achievement/progression semantics remain provisional pending Issue #88.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. Households
-- ---------------------------------------------------------------------------

CREATE TABLE public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  time_zone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT households_time_zone_length
    CHECK (char_length(time_zone) BETWEEN 1 AND 64)
);

-- Validate against PostgreSQL's installed timezone database.
CREATE FUNCTION private.validate_household_time_zone()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_timezone_names
    WHERE name = NEW.time_zone
  ) THEN
    RAISE EXCEPTION 'Invalid IANA time zone: %', NEW.time_zone
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_household_time_zone()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER households_validate_time_zone
BEFORE INSERT OR UPDATE OF time_zone ON public.households
FOR EACH ROW
EXECUTE FUNCTION private.validate_household_time_zone();

-- ---------------------------------------------------------------------------
-- 2. Household members
-- Each row represents one membership episode. Returning parents get a new row.
-- ---------------------------------------------------------------------------

CREATE TABLE public.household_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL
    REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL
    REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,

  CONSTRAINT household_members_status
    CHECK (status IN ('active', 'revoked')),
  CONSTRAINT household_members_revocation_consistency
    CHECK (
      (status = 'active' AND revoked_at IS NULL)
      OR
      (status = 'revoked' AND revoked_at IS NOT NULL)
    ),
  CONSTRAINT household_members_household_id_id_unique
    UNIQUE (household_id, id)
);

CREATE UNIQUE INDEX household_members_one_active_episode
  ON public.household_members (household_id, user_id)
  WHERE status = 'active';

CREATE INDEX household_members_user_id_idx
  ON public.household_members (user_id);

-- ---------------------------------------------------------------------------
-- 3. Child profiles
-- ---------------------------------------------------------------------------

CREATE TABLE public.child_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL
    REFERENCES public.households(id) ON DELETE CASCADE,
  nickname varchar(40) NOT NULL,
  avatar_key varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT child_profiles_nickname_not_blank
    CHECK (length(btrim(nickname)) > 0),
  CONSTRAINT child_profiles_avatar_key_not_blank
    CHECK (length(btrim(avatar_key)) > 0),
  CONSTRAINT child_profiles_household_id_id_unique
    UNIQUE (household_id, id)
);

-- ---------------------------------------------------------------------------
-- 4. Household devices
-- Credential hashes only. Never store the raw opaque device token.
-- This table is server-only.
-- ---------------------------------------------------------------------------

CREATE TABLE public.household_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL
    REFERENCES public.households(id) ON DELETE CASCADE,
  credential_hash bytea NOT NULL UNIQUE,
  paired_by_user_id uuid
    REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  rolling_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_by_user_id uuid
    REFERENCES auth.users(id) ON DELETE SET NULL,

  CONSTRAINT household_devices_hash_length
    CHECK (octet_length(credential_hash) = 32),
  CONSTRAINT household_devices_expiry_order
    CHECK (rolling_expires_at <= absolute_expires_at),
  CONSTRAINT household_devices_household_id_id_unique
    UNIQUE (household_id, id)
);

CREATE INDEX household_devices_household_id_idx
  ON public.household_devices (household_id);

-- ---------------------------------------------------------------------------
-- 5. Missions
-- assigned_child_id is nullable for an unassigned draft.
-- ---------------------------------------------------------------------------

CREATE TABLE public.missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL
    REFERENCES public.households(id) ON DELETE CASCADE,
  created_by_user_id uuid
    REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_child_id uuid,
  title varchar(120) NOT NULL,
  note varchar(500),
  points integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT missions_title_not_blank
    CHECK (length(btrim(title)) > 0),
  CONSTRAINT missions_points_positive
    CHECK (points > 0),
  CONSTRAINT missions_household_id_id_unique
    UNIQUE (household_id, id),
  CONSTRAINT missions_household_id_id_child_unique
    UNIQUE (household_id, id, assigned_child_id),
  CONSTRAINT missions_assigned_child_same_household
    FOREIGN KEY (household_id, assigned_child_id)
    REFERENCES public.child_profiles (household_id, id)
    ON DELETE NO ACTION
    DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX missions_household_created_at_idx
  ON public.missions (household_id, created_at DESC);

CREATE INDEX missions_assigned_child_idx
  ON public.missions (household_id, assigned_child_id)
  WHERE assigned_child_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 6. Mission submissions
-- child_id is an immutable snapshot of the mission's assigned child.
-- Each submission cycle is a separate historical row.
-- ---------------------------------------------------------------------------

CREATE TABLE public.mission_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL
    REFERENCES public.households(id) ON DELETE CASCADE,
  mission_id uuid NOT NULL,
  child_id uuid NOT NULL,
  cycle_number integer NOT NULL,
  status text NOT NULL DEFAULT 'pending_approval',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by_user_id uuid
    REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,

  CONSTRAINT mission_submissions_cycle_positive
    CHECK (cycle_number > 0),
  CONSTRAINT mission_submissions_status
    CHECK (status IN ('pending_approval', 'redo_requested', 'approved')),
  CONSTRAINT mission_submissions_review_consistency
    CHECK (
      (status = 'pending_approval'
        AND reviewed_at IS NULL
        AND reviewed_by_user_id IS NULL)
      OR
      (status IN ('redo_requested', 'approved')
        AND reviewed_at IS NOT NULL)
    ),
  CONSTRAINT mission_submissions_mission_cycle_unique
    UNIQUE (mission_id, cycle_number),
  CONSTRAINT mission_submissions_household_id_id_child_unique
    UNIQUE (household_id, id, child_id),

  CONSTRAINT mission_submissions_child_same_household
    FOREIGN KEY (household_id, child_id)
    REFERENCES public.child_profiles (household_id, id)
    ON DELETE NO ACTION
    DEFERRABLE INITIALLY DEFERRED,

  CONSTRAINT mission_submissions_mission_child_match
    FOREIGN KEY (household_id, mission_id, child_id)
    REFERENCES public.missions (household_id, id, assigned_child_id)
    ON DELETE NO ACTION
    DEFERRABLE INITIALLY DEFERRED
);

CREATE UNIQUE INDEX mission_submissions_one_pending_per_mission
  ON public.mission_submissions (mission_id)
  WHERE status = 'pending_approval';

CREATE INDEX mission_submissions_household_child_submitted_idx
  ON public.mission_submissions
    (household_id, child_id, submitted_at DESC);

-- Preserve the child identity recorded when a submission is created.
CREATE FUNCTION private.prevent_submission_child_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.child_id IS DISTINCT FROM OLD.child_id THEN
    RAISE EXCEPTION 'A submission child snapshot cannot be changed'
      USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_submission_child_change()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER mission_submissions_prevent_child_change
BEFORE UPDATE OF child_id ON public.mission_submissions
FOR EACH ROW
EXECUTE FUNCTION private.prevent_submission_child_change();


-- ---------------------------------------------------------------------------
-- 7. Points ledger
-- One award per approved submission. Rows cannot be updated.
-- Explicit child deletion may delete that child's ledger rows.
-- ---------------------------------------------------------------------------

CREATE TABLE public.points_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL
    REFERENCES public.households(id) ON DELETE CASCADE,
  child_id uuid NOT NULL,
  submission_id uuid NOT NULL UNIQUE,
  points_awarded integer NOT NULL,
  approved_by_user_id uuid
    REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT points_ledger_points_positive
    CHECK (points_awarded > 0),
  CONSTRAINT points_ledger_household_submission_child_unique
    UNIQUE (household_id, submission_id, child_id),

  CONSTRAINT points_ledger_child_same_household
    FOREIGN KEY (household_id, child_id)
    REFERENCES public.child_profiles (household_id, id)
    ON DELETE NO ACTION
    DEFERRABLE INITIALLY DEFERRED,

  CONSTRAINT points_ledger_submission_child_match
    FOREIGN KEY (household_id, submission_id, child_id)
    REFERENCES public.mission_submissions
      (household_id, id, child_id)
    ON DELETE NO ACTION
    DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX points_ledger_household_child_approved_idx
  ON public.points_ledger
    (household_id, child_id, approved_at DESC);

CREATE FUNCTION private.prevent_points_ledger_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  -- Permit only FK-driven removal of deleted adult attribution.
  IF NEW.approved_by_user_id IS NULL
     AND OLD.approved_by_user_id IS NOT NULL
     AND (to_jsonb(NEW) - 'approved_by_user_id')
         = (to_jsonb(OLD) - 'approved_by_user_id') THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Points ledger rows are immutable'
    USING ERRCODE = '55000';
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_points_ledger_update()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER points_ledger_prevent_update
BEFORE UPDATE ON public.points_ledger
FOR EACH ROW
EXECUTE FUNCTION private.prevent_points_ledger_update();

-- ---------------------------------------------------------------------------
-- 8. Household unlocks
-- Provisional structure; progression semantics will be revisited under #88.
-- ---------------------------------------------------------------------------

CREATE TABLE public.household_unlocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL
    REFERENCES public.households(id) ON DELETE CASCADE,
  location_key varchar(80) NOT NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  qualifying_points integer NOT NULL,
  threshold_points integer NOT NULL,

  CONSTRAINT household_unlocks_location_not_blank
    CHECK (length(btrim(location_key)) > 0),
  CONSTRAINT household_unlocks_qualifying_points_nonnegative
    CHECK (qualifying_points >= 0),
  CONSTRAINT household_unlocks_threshold_positive
    CHECK (threshold_points > 0),
  CONSTRAINT household_unlocks_household_location_unique
    UNIQUE (household_id, location_key)
);

-- ---------------------------------------------------------------------------
-- Security baseline
-- Enable RLS on all application tables.
-- No policies or client grants are created in this migration.
-- ---------------------------------------------------------------------------

ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.child_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_unlocks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.households,
  public.household_members,
  public.child_profiles,
  public.household_devices,
  public.missions,
  public.mission_submissions,
  public.points_ledger,
  public.household_unlocks
FROM PUBLIC, anon, authenticated, service_role;
