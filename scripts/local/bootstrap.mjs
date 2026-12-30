// Local-only development bootstrap (Issue #138). See docs/LOCAL-DEVELOPMENT.md.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { LocalOnlyError, assertLocalDockerHost, assertLocalEnvironment, assertLoopbackUrl, resolveDockerHost } from "./guards.mjs";
import { SEED, approveFirstDeviceSql, findAdultSql, seedSql } from "./sql.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const supabaseBin = path.join(root, "node_modules", ".bin", "supabase");
const CONTAINER = "supabase_db_jinglebuddy"; // project_id in supabase/config.jsonc
const SITE_URL = "http://127.0.0.1:3000";

function run(command, args, options = {}) {
  return execFileSync(command, args, { cwd: root, encoding: "utf8", ...options });
}

function guard() {
  const files = readdirSync(root).filter((name) => /^(\.env(\..+)?|\.dev\.vars)$/.test(name) && name !== ".env.example");
  assertLocalEnvironment([process.env, ...files.map((name) => parseEnv(readFileSync(path.join(root, name), "utf8")))]);
  const host = resolveDockerHost(process.env, (context) => {
    const args = ["context", "inspect"];
    if (context) args.push(context);
    args.push("--format", "{{.Endpoints.docker.Host}}");
    return run("docker", args).trim();
  });
  assertLocalDockerHost(host);
}

function psql(sql) {
  return run(
    "docker",
    ["exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-qtA", "-v", "ON_ERROR_STOP=1"],
    { input: sql },
  ).trim();
}

function localStack() {
  const status = parseEnv(run(supabaseBin, ["status", "-o", "env"], { stdio: ["ignore", "pipe", "ignore"] }));
  assertLoopbackUrl(status.API_URL ?? "", "Supabase API URL");
  const publishableKey = status.PUBLISHABLE_KEY || status.ANON_KEY;
  if (!publishableKey || !status.SERVICE_ROLE_KEY) throw new Error("`supabase status` did not report local keys.");
  return { apiUrl: status.API_URL, publishableKey, serviceRoleKey: status.SERVICE_ROLE_KEY };
}

function writeEnvFile(stack) {
  const file = path.join(root, ".env.local");
  const values = {
    NEXT_PUBLIC_SUPABASE_URL: stack.apiUrl,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: stack.publishableKey,
    SUPABASE_SERVICE_ROLE_KEY: stack.serviceRoleKey,
    NEXT_PUBLIC_SITE_URL: SITE_URL,
    JINGLEBUDDY_LOCAL_PARENT_EMAIL: SEED.email,
  };
  const kept = existsSync(file)
    ? readFileSync(file, "utf8").split("\n").filter((line) => line && !Object.keys(values).some((key) => line.startsWith(`${key}=`)))
    : [];
  const lines = [...kept, ...Object.entries(values).map(([key, value]) => `${key}=${value}`)];
  writeFileSync(file, `${lines.join("\n")}\n`, { mode: 0o600 });
  // writeFileSync's mode only applies to newly created files. Tighten an
  // existing file too, before it contains the local service-role key.
  chmodSync(file, 0o600);
}

async function seed(stack) {
  if (!psql(findAdultSql)) {
    const response = await fetch(new URL("/auth/v1/admin/users", stack.apiUrl), {
      method: "POST",
      headers: {
        apikey: stack.serviceRoleKey,
        authorization: `Bearer ${stack.serviceRoleKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ email: SEED.email, email_confirm: true }),
      redirect: "error",
    });
    if (!response.ok) throw new Error(`Could not create the synthetic adult (HTTP ${response.status}).`);
  }
  psql(seedSql);
  console.log(`Seeded synthetic adult ${SEED.email}`);
  console.log(`Seeded household ${SEED.householdId} with child "${SEED.childNickname}"`);
}

async function main([command, argument]) {
  if (!["setup", "seed", "reset", "trust-device"].includes(command)) {
    throw new Error("Usage: bootstrap.mjs setup | seed | reset | trust-device <request-id>");
  }
  guard();

  if (command === "setup") run(supabaseBin, ["start"], { stdio: ["ignore", "ignore", "inherit"] });
  if (command === "reset") run(supabaseBin, ["db", "reset", "--local", "--no-seed"], { stdio: "inherit" });

  if (command === "trust-device") {
    if (!psql(approveFirstDeviceSql(argument))) {
      throw new Error(
        "Not approved. The request must be a pending, unexpired parent-mode request, and the household must have no trusted parent device. To add another device, approve it from the trusted one.",
      );
    }
    console.log("Approved. Finish pairing in the browser that made the request.");
    return;
  }

  const stack = localStack();
  writeEnvFile(stack);
  await seed(stack);
}

main(process.argv.slice(2)).catch((error) => {
  // Child process errors can echo input; print only the first line.
  const message = String(error?.message ?? error).split("\n")[0];
  console.error(error instanceof LocalOnlyError ? `Local-only safety check failed: ${message}` : message);
  process.exitCode = 1;
});
