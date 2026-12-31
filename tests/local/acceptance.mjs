// End-to-end check of the local bootstrap against a real local Supabase stack.
// Destructive to the local database: it resets it first. Run: npm run test:local
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { SEED } from "../../scripts/local/sql.mjs";

const SITE = "http://127.0.0.1:3000";
const LOCALHOST_SITE = "http://localhost:3000";
const MAIL = "http://127.0.0.1:54324";
const LOOPBACK_SITES = [SITE, LOCALHOST_SITE];

const bootstrap = (...args) =>
  execFileSync(process.execPath, ["scripts/local/bootstrap.mjs", ...args], { encoding: "utf8", stdio: "pipe" });

const count = (sql) =>
  execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_jinglebuddy", "psql", "-U", "postgres", "-qtA", "-c", sql],
    { encoding: "utf8" },
  ).trim();

/** A minimal isolated browser profile: cookies are stored per hostname. */
function profile(site = SITE) {
  const jars = new Map();
  const jarFor = (url) => {
    const host = new URL(url, site).host;
    if (!jars.has(host)) jars.set(host, new Map());
    return jars.get(host);
  };
  return {
    site,
    get jar() {
      return jarFor(site);
    },
    async fetch(url, init = {}) {
      const target = new URL(url, site);
      const jar = jarFor(target);
      const headers = new Headers(init.headers);
      headers.set("origin", target.origin);
      headers.set("cookie", [...jar].map(([name, value]) => `${name}=${value}`).join("; "));
      const response = await fetch(target, { ...init, headers, redirect: "manual" });
      for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(";");
        const name = pair.slice(0, pair.indexOf("="));
        const value = pair.slice(pair.indexOf("=") + 1);
        if (value) jar.set(name, value);
        else jar.delete(name);
      }
      return response;
    },
    post(url, body) {
      return this.fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    },
  };
}

async function waitFor(label, probe) {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const value = await probe().catch(() => null);
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Timed out waiting for ${label}.`);
}

/** Fresh magic-link sign-in through the local mail inbox. */
async function signIn(browser, site = browser.site ?? SITE) {
  await fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });
  // Local Auth enforces a one-second minimum between magic-link emails.
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const sent = await browser.fetch("/api/auth/magic-link", { method: "POST", body: new URLSearchParams({ email: SEED.email, next: "/parent" }) });
  assert.equal(sent.status, 303, "magic link requested");
  assert.equal(new URL(sent.headers.get("location"), site).origin, site, "check-email stays on the requesting host");

  const link = await waitFor("the magic-link email", async () => {
    const { messages } = await (await fetch(`${MAIL}/api/v1/messages`)).json();
    if (!messages?.length) return null;
    const message = await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json();
    return message.Text.match(/http:\/\/127\.0\.0\.1:54321\/auth\/v1\/verify[^\s)]+/)?.[0];
  });
  const verificationUrl = new URL(link);
  const requestedRedirect = verificationUrl.searchParams.get("redirect_to");
  assert.equal(
    requestedRedirect,
    `${site}/auth/callback?next=%2Fparent`,
    "the email verification link preserves the requested application callback",
  );

  const verified = await fetch(link, { redirect: "manual" });
  assert.ok(verified.status >= 300 && verified.status < 400, "email verification redirects");
  const callbackUrl = new URL(verified.headers.get("location"));
  assert.equal(callbackUrl.origin, site, "verification returns to the local app origin");
  assert.equal(callbackUrl.pathname, "/auth/callback", "verification reaches the auth callback, not the homepage");
  assert.equal(callbackUrl.searchParams.get("next"), "/parent", "callback preserves the parent destination");

  const callback = await browser.fetch(callbackUrl.toString());
  const location = callback.headers.get("location");
  assert.ok(location, "callback redirects after a successful sign-in");
  const finalLocation = new URL(location, site);
  assert.equal(finalLocation.origin, site, "callback stays on the same loopback host that requested the link");
  assert.equal(finalLocation.pathname, "/parent", "signed in and returned to the parent dashboard");
  assert.ok(browser.jar.has("jb_as"), "application session issued");

  const parent = await browser.fetch("/parent");
  assert.equal(parent.status, 200, "parent dashboard is reachable on the same host after sign-in");
}

async function assertDevOrigins(site) {
  for (const origin of LOOPBACK_SITES) {
    const allowed = await fetch(`${site}/_next/hmr`, { headers: { origin } });
    assert.notEqual(allowed.status, 403, `${origin} is allowed to request dev HMR resources from ${site}`);
  }
  const blocked = await fetch(`${site}/_next/hmr`, { headers: { origin: "http://evil.example:3000" } });
  assert.equal(blocked.status, 403, "untrusted origins cannot request Next.js dev resources");
}

async function requestPairing(browser) {
  const response = await browser.post("/api/devices/pairing-request", {
    intendedMode: "parent",
    installationId: randomBytes(32).toString("base64url"),
  });
  assert.equal(response.status, 200, "pairing request");
  return response.json();
}

bootstrap("setup");
bootstrap("reset");
bootstrap("seed");
bootstrap("seed");
execFileSync(process.execPath, ["tests/local/concurrent-mission-review.mjs"], { stdio: "inherit" });
assert.equal(
  count(
    "select (select count(*) from auth.users),(select count(*) from households),(select count(*) from household_members),(select count(*) from child_profiles),(select count(*) from household_devices)",
  ),
  "1|1|1|1|0",
  "seeding is idempotent and creates no device",
);

const app = spawn("node_modules/.bin/next", ["dev", "-H", "127.0.0.1", "-p", "3000"], { stdio: "inherit" });
try {
  await waitFor("the app", async () => (await fetch(`${SITE}/sign-in`)).ok);
  await waitFor("localhost", async () => (await fetch(`${LOCALHOST_SITE}/sign-in`)).ok);
  await assertDevOrigins(SITE);
  await assertDevOrigins(LOCALHOST_SITE);

  const unknownSignIn = await fetch(`${SITE}/api/auth/magic-link`, {
    method: "POST",
    headers: { origin: SITE },
    body: new URLSearchParams({ email: "nobody-unknown@example.invalid", next: "/parent" }),
    redirect: "manual",
  });
  assert.equal(unknownSignIn.status, 303, "unknown emails get the same check-email redirect");
  assert.equal(new URL(unknownSignIn.headers.get("location"), SITE).pathname, "/auth/check-email");

  const localhostBrowser = profile(LOCALHOST_SITE);
  await signIn(localhostBrowser, LOCALHOST_SITE);
  const localhostPairing = await localhostBrowser.post("/api/devices/pairing-request", {
    intendedMode: "parent",
    displayName: "Localhost probe",
    installationId: randomBytes(32).toString("base64url"),
  });
  assert.equal(localhostPairing.status, 200, "localhost pairing request uses the default loopback Origin allowlist");
  const missingOrigin = await fetch(`${LOCALHOST_SITE}/api/devices/pairing-request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      intendedMode: "parent",
      installationId: randomBytes(32).toString("base64url"),
    }),
  });
  assert.equal(missingOrigin.status, 403, "missing Origin stays fail-closed");

  const first = profile();
  await signIn(first);

  const context = await first.fetch(`/api/parent/household-context?householdId=${SEED.householdId}`);
  assert.equal(context.status, 200, "active membership in the seeded household");

  // First device: ordinary request and claim, local-only approval in between.
  const one = await requestPairing(first);
  bootstrap("trust-device", one.requestId);
  assert.equal((await first.post("/api/devices/pairing-claim", { token: one.token })).status, 200, "first claim");
  assert.equal((await first.post("/api/auth/sign-out", {})).status, 200, "sign out keeps going");
  await signIn(first);
  assert.equal((await first.fetch(`/api/parent/devices?householdId=${SEED.householdId}`)).status, 200, "returning trusted device resumes after magic link");
  assert.equal((await first.post("/api/kid/missions", {})).status, 401, "parent device cannot load Kid Mode missions");

  // PIN setup resolves the device through the ordinary parent credential check.
  const pin = await first.post("/api/parent/pin/establish", { householdId: SEED.householdId, pin: "246802" });
  assert.equal(pin.status, 201, "first device passes ordinary validation");
  assert.equal((await first.post("/api/parent/devices/pairing-approve", {
    householdId: SEED.householdId, requestId: "00000000-0000-4000-8000-000000000099", token: "token-value-long-enough",
  })).status, 403, "pairing approval requires a fresh PIN step-up");
  assert.equal((await first.post("/api/parent/pin/verify", { householdId: SEED.householdId, pin: "246802" })).status, 200, "PIN step-up established");

  const kid = profile();
  const kidPairing = await kid.post("/api/kid/pairing-request", {
    displayName: "Acceptance tablet",
    installationId: randomBytes(32).toString("base64url"),
  });
  assert.equal(kidPairing.status, 200, "kid pairing request");
  const kidRequest = await kidPairing.json();
  assert.equal((await first.post("/api/parent/devices/kid-pairing-preview", {
    householdId: SEED.householdId, requestId: kidRequest.requestId, token: kidRequest.token,
  })).status, 200, "kid preview");
  assert.equal((await first.post("/api/parent/devices/kid-pairing-approve", {
    householdId: SEED.householdId, requestId: kidRequest.requestId, token: kidRequest.token,
  })).status, 200, "kid approve");
  assert.equal((await kid.post("/api/kid/pairing-claim", { token: kidRequest.token })).status, 200, "kid claim");
  assert.equal((await kid.post("/api/kid/missions", {})).status, 200, "paired kid can read household missions");
  const createdMission = await first.post("/api/parent/missions", {
    householdId: SEED.householdId, title: "Acceptance stockings", points: 5,
  });
  assert.equal(createdMission.status, 201, "parent can create a mission");
  const { id: missionId } = await createdMission.json();
  assert.equal((await first.post("/api/parent/missions/assign", {
    householdId: SEED.householdId, missionId, childId: SEED.childId,
  })).status, 200, "parent can assign the mission");
  assert.equal((await first.post("/api/kid/submissions", { missionId })).status, 401, "parent-mode device cannot submit Kid Mode missions");
  assert.equal((await kid.post("/api/kid/submissions", { missionId })).status, 201, "paired kid device can submit an assigned mission");
  assert.ok([401, 403].includes((await kid.fetch(`/api/parent/missions?householdId=${SEED.householdId}`)).status), "kid device cannot list parent missions");
  assert.ok([401, 403].includes((await kid.post("/api/parent/missions", {
    householdId: SEED.householdId, title: "Kid cannot create", points: 5,
  })).status), "kid device cannot create missions");
  assert.ok([401, 403].includes((await kid.post("/api/parent/missions/review", {
    householdId: SEED.householdId, submissionId: SEED.householdId, action: "approve",
  })).status), "kid device cannot approve missions");
  assert.ok([401, 403].includes((await kid.fetch(`/api/parent/devices?householdId=${SEED.householdId}`)).status), "kid device cannot list parent devices");

  assert.equal((await first.post("/api/auth/sign-out-everywhere", {})).status, 200, "sign out everywhere does not require a PIN");
  await signIn(first);
  assert.equal((await first.fetch(`/api/parent/devices?householdId=${SEED.householdId}`)).status, 200, "sign out everywhere keeps device trust");
  assert.equal((await first.post("/api/parent/pin/verify", { householdId: SEED.householdId, pin: "246802" })).status, 200, "PIN step-up after returning sign-in");

  // Second profile: normal request, approval and claim.
  const second = profile();
  const two = await requestPairing(second);
  assert.equal((await first.post("/api/parent/devices/pairing-preview", {
    householdId: SEED.householdId, requestId: two.requestId, token: two.token,
  })).status, 200, "preview binds the pending request to the household");
  const pendingInventory = await (await first.fetch(`/api/parent/devices?householdId=${SEED.householdId}`)).json();
  assert.ok(pendingInventory.pendingRequests?.some((item) => item.requestId === two.requestId && item.status === "pending"), "pending parent registration is listed");
  assert.throws(() => bootstrap("trust-device", two.requestId), "local approval is for the first device only");
  assert.equal((await second.post("/api/devices/pairing-claim", { token: two.token })).status, 409, "unapproved claim refused");
  const approval = { householdId: SEED.householdId, requestId: two.requestId, token: two.token };
  assert.equal((await second.post("/api/parent/devices/pairing-approve", approval)).status, 401, "approval needs sign-in");
  assert.equal((await first.post("/api/parent/devices/pairing-approve", approval)).status, 200, "approved");
  const claimed = await second.post("/api/devices/pairing-claim", { token: two.token });
  assert.equal(claimed.status, 200, "second claim");
  const notices = await (await first.fetch(`/api/parent/notifications?householdId=${SEED.householdId}`)).json();
  assert.ok(notices.notifications?.some((item) => item.eventType === "device_paired"), "pairing event recorded");
  const mail = await (await fetch(`${MAIL}/api/v1/messages`)).json();
  assert.ok((mail.messages ?? []).some((item) => String(item.Subject ?? item.subject ?? "").includes("device was paired")), "pairing email reached Mailpit");
  const { deviceId: secondDeviceId } = await claimed.json();

  const inventory = await (await first.fetch(`/api/parent/devices?householdId=${SEED.householdId}`)).json();
  assert.equal(inventory.devices.filter((device) => !device.revoked && device.intendedMode === "parent").length, 2, "two trusted parent devices");
  assert.equal(inventory.devices.filter((device) => !device.revoked && device.intendedMode === "kid").length, 1, "paired kid device is listed");

  // PIN recovery: requested on the first device, approved on the second after its own fresh sign-in.
  const { householdId } = SEED;
  await signIn(second);
  const requested = await first.post("/api/parent/pin/recovery/request", { householdId });
  assert.equal(requested.status, 201, "recovery requested");
  const { requestId } = await requested.json();
  const decision = { householdId, requestId };
  assert.equal((await first.post("/api/parent/pin/recovery/approve", decision)).status, 409, "no self-approval");
  const pending = await (await second.fetch(`/api/parent/pin/recovery/requests?householdId=${householdId}`)).json();
  assert.ok(pending.requests?.some((request) => request.requestId === requestId), "second device sees the request");
  assert.equal((await second.post("/api/parent/pin/recovery/approve", decision)).status, 403, "recovery approval requires PIN step-up");
  assert.equal((await second.post("/api/parent/pin/verify", { householdId, pin: "246802" })).status, 200, "second device PIN step-up");
  assert.equal((await second.post("/api/parent/pin/recovery/approve", decision)).status, 200, "recovery approved");
  assert.equal((await first.post("/api/parent/pin/recovery/complete", { householdId, pin: "864209" })).status, 200, "PIN replaced");
  assert.equal((await first.post("/api/parent/pin/verify", { householdId, pin: "864209" })).status, 200, "new PIN works");
  assert.equal((await first.post("/api/parent/pin/verify", { householdId, pin: "246802" })).status, 401, "old PIN refused");

  // Revocation: the second device loses trust on its next request.
  const revoked = await first.post("/api/parent/devices/revoke", { householdId, deviceId: secondDeviceId });
  assert.equal(revoked.status, 200, "second device revoked");
  assert.equal((await second.post("/api/parent/pin/verify", { householdId, pin: "864209" })).status, 403, "revoked device cannot use the PIN");
  assert.equal((await second.post("/api/parent/pin/recovery/request", { householdId })).status, 403, "revoked device cannot start recovery");

  // The revoked device is still signed in to Auth, but cannot manage devices or let itself back in.
  const again = await requestPairing(second);
  const selfApproval = { householdId, requestId: again.requestId, token: again.token };
  assert.equal((await second.post("/api/parent/devices/pairing-approve", selfApproval)).status, 403, "cannot approve itself");
  assert.equal((await second.fetch(`/api/parent/devices?householdId=${householdId}`)).status, 403, "cannot list devices");
  const target = inventory.devices.find((device) => device.deviceId !== secondDeviceId && device.intendedMode === "parent").deviceId;
  assert.equal((await second.post("/api/parent/devices/revoke", { householdId, deviceId: target })).status, 403, "cannot revoke");

  // Signed in, but with no device credential at all.
  const bare = profile();
  for (const [name, value] of first.jar) if (name !== "jb_device") bare.jar.set(name, value);
  assert.equal((await bare.post("/api/parent/devices/pairing-approve", selfApproval)).status, 403, "sign-in alone cannot approve");

  execFileSync("npx", ["playwright", "test", "-c", "playwright.local.config.ts"], {
    stdio: "inherit",
    env: { ...process.env, PLAYWRIGHT_HTML_OPEN: "never" },
  });

  console.log("Local bootstrap acceptance passed.");
} finally {
  app.kill();
}
