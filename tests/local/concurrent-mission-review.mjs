// Concurrent approval evidence: two overlapping review calls must award once.
// Local synthetic fixtures only. Invoked from npm run test:local.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";

const USER = "d1000000-0000-4000-8000-000000000001";
const HOUSEHOLD = "d2000000-0000-4000-8000-000000000001";
const CHILD = "d3000000-0000-4000-8000-000000000001";
const MISSION = "d4000000-0000-4000-8000-000000000001";
const SUBMISSION = "d5000000-0000-4000-8000-000000000001";

function sql(query) {
  return execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_jinglebuddy", "psql", "-U", "postgres", "-qtA", "-c", query],
    { encoding: "utf8" },
  ).trim();
}

function sqlAsync(query) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "docker",
      ["exec", "-i", "supabase_db_jinglebuddy", "psql", "-U", "postgres", "-qtA", "-c", query],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("close", (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr || `psql exited ${code}`));
    });
  });
}

function cleanup() {
  sql(`DELETE FROM public.points_ledger WHERE submission_id = '${SUBMISSION}'`);
  sql(`DELETE FROM public.mission_submissions WHERE id = '${SUBMISSION}'`);
  sql(`DELETE FROM public.missions WHERE id = '${MISSION}'`);
  sql(`DELETE FROM public.child_profiles WHERE id = '${CHILD}'`);
  sql(`DELETE FROM public.household_members WHERE household_id = '${HOUSEHOLD}'`);
  sql(`DELETE FROM public.households WHERE id = '${HOUSEHOLD}'`);
  sql(`DELETE FROM auth.users WHERE id = '${USER}'`);
}

cleanup();
sql(`INSERT INTO auth.users (id, aud, role, email) VALUES ('${USER}', 'authenticated', 'authenticated', 'concurrent-parent@example.invalid')`);
sql(`INSERT INTO public.households (id, time_zone) VALUES ('${HOUSEHOLD}', 'America/New_York')`);
sql(`INSERT INTO public.household_members (household_id, user_id, status) VALUES ('${HOUSEHOLD}', '${USER}', 'active')`);
sql(`INSERT INTO public.child_profiles (id, household_id, nickname, avatar_key) VALUES ('${CHILD}', '${HOUSEHOLD}', 'Snowflake', 'elf')`);
sql(`INSERT INTO public.missions (id, household_id, created_by_user_id, assigned_child_id, title, points) VALUES ('${MISSION}', '${HOUSEHOLD}', '${USER}', '${CHILD}', 'Hang the stockings', 15)`);
sql(`INSERT INTO public.mission_submissions (id, household_id, mission_id, child_id, cycle_number, status) VALUES ('${SUBMISSION}', '${HOUSEHOLD}', '${MISSION}', '${CHILD}', 1, 'pending_approval')`);

const review = `SELECT public.review_mission_submission('${USER}', '${HOUSEHOLD}', '${SUBMISSION}', 'approve')`;
const results = await Promise.all([sqlAsync(review), sqlAsync(review)]);
const normalized = results.map((value) => value.split("\n").filter(Boolean).at(-1));

assert.equal(normalized.filter((value) => value === "approved").length, 1, "exactly one concurrent approval succeeds");
assert.equal(normalized.filter((value) => value === "already_approved").length, 1, "the overlapping approval is idempotent");
assert.equal(sql(`SELECT status FROM public.mission_submissions WHERE id = '${SUBMISSION}'`), "approved");
assert.equal(sql(`SELECT count(*) FROM public.points_ledger WHERE submission_id = '${SUBMISSION}'`), "1");
assert.equal(sql(`SELECT coalesce(sum(points_awarded), 0) FROM public.points_ledger WHERE submission_id = '${SUBMISSION}'`), "15");

cleanup();
console.log("Concurrent mission review awarded points exactly once.");
