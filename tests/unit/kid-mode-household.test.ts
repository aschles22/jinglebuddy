import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  validateReturningDeviceCredential: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/device-credentials", () => ({
  validateReturningDeviceCredential: mocks.validateReturningDeviceCredential,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { loadKidHouseholdState } from "@/lib/kid-mode/household";

const householdA = "11111111-1111-4111-8111-111111111111";
const householdB = "99999999-9999-4999-8999-999999999999";
const deviceA = "22222222-2222-4222-8222-222222222222";
const childA = "33333333-3333-4333-8333-333333333333";
const childB = "44444444-4444-4444-8444-444444444444";
const missionA = "55555555-5555-4555-8555-555555555555";
const missionB = "66666666-6666-4666-8666-666666666666";

type Row = Record<string, unknown>;

function createHouseholdStore() {
  const tables: Record<string, Row[]> = {
    child_profiles: [
      { id: childA, household_id: householdA, nickname: "Snowflake", avatar_key: "snowflake" },
      { id: childB, household_id: householdB, nickname: "Comet", avatar_key: "star" },
    ],
    missions: [
      { id: missionA, household_id: householdA, title: "Hang stockings", points: 10, assigned_child_id: childA },
      { id: missionB, household_id: householdB, title: "Other household mission", points: 20, assigned_child_id: childB },
    ],
    mission_submissions: [
      { household_id: householdA, mission_id: missionA, child_id: childA, status: "pending_approval", cycle_number: 1 },
      { household_id: householdB, mission_id: missionB, child_id: childB, status: "approved", cycle_number: 1 },
    ],
  };

  return {
    rpc(name: string, args: { p_household_id?: string }) {
      if (name !== "household_points_totals") {
        return Promise.resolve({ data: null, error: { code: "unknown" } });
      }
      const rows = args.p_household_id === householdA
        ? [{ child_id: childA, points: 10 }]
        : args.p_household_id === householdB
          ? [{ child_id: childB, points: 40 }]
          : [];
      return Promise.resolve({ data: rows, error: null });
    },
    from(table: string) {
      const filters: Array<(row: Row) => boolean> = [];
      const builder = {
        select() { return builder; },
        eq(column: string, value: unknown) {
          filters.push((row) => row[column] === value);
          return builder;
        },
        not(column: string, operator: string, value: unknown) {
          if (operator === "is" && value === null) {
            filters.push((row) => row[column] != null);
          }
          return builder;
        },
        order() { return builder; },
        then(resolve: (value: { data: Row[]; error: null }) => unknown) {
          const data = (tables[table] ?? []).filter((row) => filters.every((filter) => filter(row)));
          return Promise.resolve({ data, error: null }).then(resolve);
        },
      };
      return builder;
    },
  };
}

describe("loadKidHouseholdState household isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.validateReturningDeviceCredential.mockResolvedValue({
      deviceId: deviceA,
      householdId: householdA,
    });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(createHouseholdStore());
  });

  it("returns only the validated device household even when another household has data", async () => {
    const state = await loadKidHouseholdState();

    expect(state).toEqual({
      householdId: householdA,
      deviceId: deviceA,
      householdPoints: 10,
      children: [{ id: childA, nickname: "Snowflake", avatarKey: "snowflake", points: 10 }],
      missions: [{
        id: missionA,
        title: "Hang stockings",
        points: 10,
        childId: childA,
        status: "pending_approval",
      }],
    });
    expect(state?.children.map((child) => child.id)).not.toContain(childB);
    expect(state?.missions.map((mission) => mission.id)).not.toContain(missionB);
  });

  it("returns null when no Kid Mode device credential is present", async () => {
    mocks.validateReturningDeviceCredential.mockResolvedValue(null);
    await expect(loadKidHouseholdState()).resolves.toBeNull();
    expect(mocks.createSupabaseServiceRoleClient).not.toHaveBeenCalled();
  });
});
