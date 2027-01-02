import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

const MAIL = "http://127.0.0.1:54324";
const SITE = "http://127.0.0.1:3000";
const HOUSEHOLD = "11111111-1111-4111-8111-111111111111";

function bootstrap(...args: string[]) {
  execFileSync(process.execPath, ["scripts/local/bootstrap.mjs", ...args], {
    encoding: "utf8",
    stdio: "pipe",
  });
}

function sql(query: string) {
  return execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_jinglebuddy", "psql", "-U", "postgres", "-d", "postgres", "-qtA", "-c", query],
    { encoding: "utf8" },
  ).trim();
}

async function waitForMagicLink() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const inbox = await (await fetch(`${MAIL}/api/v1/messages`)).json() as {
      messages?: { ID: string }[];
    };
    if (inbox.messages?.length) {
      const message = await (await fetch(`${MAIL}/api/v1/message/${inbox.messages[0].ID}`)).json() as {
        Text?: string;
      };
      const link = message.Text?.match(/http:\/\/127\.0\.0\.1:54321\/auth\/v1\/verify[^\s)]+/)?.[0];
      if (link) return link;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Timed out waiting for the local magic-link email.");
}

async function signIn(page: Page) {
  await fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });
  await new Promise((resolve) => setTimeout(resolve, 1100));
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(await waitForMagicLink());
  await expect(page).toHaveURL(new RegExp(`${SITE}/parent`));
}

async function pairAndSetPin(page: Page) {
  await signIn(page);
  await page.getByLabel("Device name").fill("Kitchen laptop");
  await page.getByRole("button", { name: "Create pairing request" }).click();
  const requestId = await page.getByLabel("Request ID").inputValue();
  bootstrap("trust-device", requestId);
  await page.getByRole("button", { name: "Check approval and finish pairing" }).click();
  await page.getByRole("tab", { name: /^Devices/ }).click();
  await expect(page.getByRole("heading", { name: "Trusted parent devices" })).toBeVisible();
  await page.getByLabel("New PIN").fill("246802");
  await page.getByLabel("Confirm PIN").fill("246802");
  await page.getByRole("button", { name: "Save parent PIN" }).click();
  await expect(page.getByText("Parent PIN is set for this adult account.")).toBeVisible();
}

async function confirmPinIfAsked(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Confirm parent PIN" });
  try {
    await dialog.waitFor({ state: "visible", timeout: 2_000 });
  } catch {
    return;
  }
  await page.getByRole("textbox", { name: "Parent PIN" }).fill("246802");
  await page.getByRole("button", { name: "Verify PIN and continue" }).click();
  await expect(dialog).toHaveCount(0);
}

async function createKidRequest(kid: Page, name: string) {
  await kid.goto("/kid");
  await kid.evaluate(() => window.sessionStorage.removeItem("jb_kid_pairing_pending"));
  await kid.reload();
  await kid.getByLabel("Device name").fill(name);
  await kid.getByRole("button", { name: "Create pairing request" }).click();
  await expect(kid.getByRole("img", { name: "Device pairing QR code" })).toBeVisible();
  await expect(kid.getByText("Confirmation code", { exact: true })).toBeVisible();
  const requestId = await kid.locator("input[readonly]").nth(0).inputValue();
  const token = await kid.locator("input[readonly]").nth(1).inputValue();
  const confirmation = await kid.locator("[aria-live='polite']").innerText();
  return { requestId, token, confirmation };
}

test.describe("child-device pairing lifecycle", () => {
  test("QR pairing, confirmation match, rename, notifications, and revoke", async ({ browser }) => {
    bootstrap("reset");
    bootstrap("seed");
    const parentContext = await browser.newContext();
    const kidContext = await browser.newContext();
    const parent = await parentContext.newPage();
    const kid = await kidContext.newPage();

    await pairAndSetPin(parent);
    const request = await createKidRequest(kid, "Snowflake tablet");
    await parent.getByRole("tab", { name: /^Devices/ }).click();
    await parent.getByLabel("Child request ID").fill(request.requestId);
    await parent.getByLabel("Child pairing token").fill(request.token);
    await parent.getByRole("button", { name: "Review child device" }).click();
    await expect(parent.getByText(`Confirmation code: ${request.confirmation}`).first()).toBeVisible();
    await parent.getByRole("button", { name: "Approve child device" }).click();
    await confirmPinIfAsked(parent);
    await expect(parent.getByText("Child device approved. The child device can now finish pairing.")).toBeVisible();
    await kid.getByRole("button", { name: "Check if approved" }).click();
    await expect(kid.getByRole("button", { name: "Snowflake" })).toBeVisible();
    await parent.reload();

    await parent.getByRole("tab", { name: /^Notifications/ }).click();
    await expect(parent.getByText("A child device was paired to the household.")).toBeVisible();
    await expect(parent.getByText("Child device pairing approved.")).toBeVisible();

    await parent.getByRole("tab", { name: /^Devices/ }).click();
    const childRow = parent.getByRole("heading", { name: "Child devices" }).locator("xpath=ancestor::section").getByRole("listitem").filter({ hasText: "Snowflake tablet" });
    await childRow.getByRole("button", { name: "Rename" }).click();
    await parent.getByLabel("New child device name").fill("Hall tablet");
    await parent.getByRole("button", { name: "Save name" }).click();
    await expect(parent.getByText("Hall tablet")).toBeVisible();

    parent.once("dialog", (dialog) => dialog.accept());
    await parent.getByRole("heading", { name: "Child devices" }).locator("xpath=ancestor::section").getByRole("listitem").filter({ hasText: "Hall tablet" }).getByRole("button", { name: "Revoke access" }).click();
    await confirmPinIfAsked(parent);
    await expect(parent.getByText("Device access revoked.")).toBeVisible();
    await parent.getByRole("tab", { name: /^Notifications/ }).click();
    await expect(parent.getByText("A household device was disconnected.")).toBeVisible();

    const kidMissions = await kidContext.request.post("/api/kid/missions", { headers: { origin: SITE } });
    expect(kidMissions.status()).toBe(401);
    await kid.reload();
    await expect(kid.getByRole("heading", { name: "This device was disconnected" })).toBeVisible();

    await parentContext.close();
    await kidContext.close();
  });

  test("expired, replayed, superseded, and concurrent child approvals fail closed", async ({ browser }) => {
    bootstrap("reset");
    bootstrap("seed");
    const parentContext = await browser.newContext();
    const kidContext = await browser.newContext();
    const parent = await parentContext.newPage();
    const kid = await kidContext.newPage();
    await pairAndSetPin(parent);

    const expired = await createKidRequest(kid, "Expired tablet");
    sql(`UPDATE private.device_pairing_requests SET created_at = now() - interval '10 minutes', expires_at = now() - interval '1 minute' WHERE id = '${expired.requestId}'`);
    const expiredClaim = await kidContext.request.post("/api/kid/pairing-claim", {
      headers: { origin: SITE, "content-type": "application/json" },
      data: { token: expired.token },
    });
    expect(expiredClaim.status()).toBe(409);

    const first = await createKidRequest(kid, "Superseded tablet");
    const second = await createKidRequest(kid, "Superseded tablet");
    expect(second.requestId).not.toBe(first.requestId);
    await parent.getByRole("tab", { name: /^Devices/ }).click();
    await parent.getByLabel("Child request ID").fill(first.requestId);
    await parent.getByLabel("Child pairing token").fill(first.token);
    await parent.getByRole("button", { name: "Review child device" }).click();
    await expect(parent.getByText("Household confirmed by the server. Status: cancelled.")).toBeVisible();

    const preview = await parentContext.request.post("/api/parent/devices/kid-pairing-preview", {
      headers: { origin: SITE, "content-type": "application/json" },
      data: { householdId: HOUSEHOLD, requestId: second.requestId, token: second.token },
    });
    expect(preview.status()).toBe(200);

    const pin = await parentContext.request.post("/api/parent/pin/verify", {
      headers: { origin: SITE, "content-type": "application/json" },
      data: { householdId: HOUSEHOLD, pin: "246802" },
    });
    expect(pin.status()).toBe(200);

    const [approveA, approveB] = await Promise.all([
      parentContext.request.post("/api/parent/devices/kid-pairing-approve", {
        headers: { origin: SITE, "content-type": "application/json" },
        data: { householdId: HOUSEHOLD, requestId: second.requestId, token: second.token },
      }),
      parentContext.request.post("/api/parent/devices/kid-pairing-approve", {
        headers: { origin: SITE, "content-type": "application/json" },
        data: { householdId: HOUSEHOLD, requestId: second.requestId, token: second.token },
      }),
    ]);
    const approveStatuses = [approveA.status(), approveB.status()].sort();
    expect(approveStatuses).toEqual([200, 409]);

    const claim = await kidContext.request.post("/api/kid/pairing-claim", {
      headers: { origin: SITE, "content-type": "application/json" },
      data: { token: second.token },
    });
    expect(claim.status()).toBe(200);
    const replay = await kidContext.request.post("/api/kid/pairing-claim", {
      headers: { origin: SITE, "content-type": "application/json" },
      data: { token: second.token },
    });
    expect(replay.status()).toBe(409);

    await parentContext.close();
    await kidContext.close();
  });
});
