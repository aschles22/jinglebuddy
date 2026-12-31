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
  await page.getByRole("tab", { name: /^Missions/ }).click();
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

async function pairKid(parent: Page, kid: Page) {
  await kid.goto("/kid");
  await kid.getByLabel("Device name").fill("Snowflake tablet");
  await kid.getByRole("button", { name: "Create pairing request" }).click();
  await expect(kid.getByText("Request ID (fallback)")).toBeVisible();
  const kidRequestId = await kid.locator("input[readonly]").nth(0).inputValue();
  const kidToken = await kid.locator("input[readonly]").nth(1).inputValue();
  await parent.getByRole("tab", { name: /^Devices/ }).click();
  await parent.getByLabel("Child request ID").fill(kidRequestId);
  await parent.getByLabel("Child pairing token").fill(kidToken);
  await parent.getByRole("button", { name: "Review child device" }).click();
  await parent.getByRole("button", { name: "Approve child device" }).click();
  await confirmPinIfAsked(parent);
  await expect(parent.getByText("Child device approved. The child device can now finish pairing.")).toBeVisible();
  await parent.getByRole("tab", { name: /^Missions/ }).click();
  await kid.getByRole("button", { name: "Check if approved" }).click();
  await expect(kid.getByRole("button", { name: "Snowflake" })).toBeVisible();
}

test.describe("parent mission management", () => {
  test("create, edit, assign, approve, redo, and negative paths", async ({ browser }) => {
    bootstrap("reset");
    bootstrap("seed");

    const parentContext = await browser.newContext();
    const kidContext = await browser.newContext();
    const parent = await parentContext.newPage();
    const kid = await kidContext.newPage();
    await pairAndSetPin(parent);
    await pairKid(parent, kid);

    await expect(parent.getByText("No household missions yet.")).toBeVisible();
    await expect(parent.getByText("Points are earned only when you approve a completed mission.")).toBeVisible();
    await expect(parent.getByRole("heading", { name: "Starter mission templates" })).toBeVisible();
    await expect(parent.getByText("Put toys or books away · 5 suggested points")).toBeVisible();
    await expect(parent.getByLabel("Enter PIN to confirm a step-up")).toHaveCount(0);

    await parent.getByRole("listitem").filter({ hasText: "Set or clear the table" }).getByRole("button", { name: "Use template" }).click();
    await expect(parent.getByLabel("New mission title")).toHaveValue("Set or clear the table");
    await expect(parent.getByLabel("Points")).toHaveValue("10");
    await parent.getByLabel("Points").fill("12");
    await parent.getByRole("button", { name: "Create mission" }).click();
    await expect(parent.getByText("Mission created.")).toBeVisible();
    await expect(parent.getByText("Set or clear the table", { exact: true })).toBeVisible();
    await expect(parent.getByRole("listitem").filter({ hasText: "Set or clear the table" }).filter({ hasText: "12 pts" })).toBeVisible();

    await expect(parent.getByRole("button", { name: "Create mission" })).toBeDisabled();

    await parent.getByLabel("New mission title").fill("Hang the stockings");
    await parent.getByLabel("Points").fill("15");
    await parent.getByRole("button", { name: "Create mission" }).click();
    await expect(parent.getByText("Mission created.")).toBeVisible();

    await parent.getByRole("listitem").filter({ hasText: "Hang the stockings" }).getByRole("button", { name: "Edit" }).click();
    await parent.getByLabel("Mission title", { exact: true }).fill("Hang the stockings carefully");
    await parent.locator("#edit-mission-points").fill("20");
    await parent.getByRole("button", { name: "Save mission" }).click();
    await expect(parent.getByText("Mission updated.")).toBeVisible();
    await expect(parent.getByText("Hang the stockings carefully", { exact: true })).toBeVisible();

    await parent.getByLabel("Mission to assign").selectOption({ label: "Hang the stockings carefully (20 pts)" });
    await parent.getByLabel("Child", { exact: true }).selectOption({ label: "Snowflake" });
    await parent.getByRole("button", { name: "Assign" }).click();
    await expect(parent.getByText("Mission assigned.")).toBeVisible();

    await kid.getByRole("button", { name: "Snowflake" }).click();
    await kid.getByRole("button", { name: "Done!" }).click();
    await expect(kid.getByText("Waiting for Grown-Up Check.")).toBeVisible();

    await parent.reload();
    await parent.getByRole("button", { name: "Request redo" }).click();
    await expect(parent.getByText("Redo requested. No points were awarded.")).toBeVisible();
    await expect(parent.getByText("Household points earned: 0")).toBeVisible();
    expect(sql(`SELECT coalesce(sum(points_awarded),0) FROM public.points_ledger WHERE household_id = '${HOUSEHOLD}'`)).toBe("0");

    await kid.reload();
    await kid.getByRole("button", { name: "Snowflake" }).click();
    await kid.getByRole("button", { name: "Done!" }).click();
    await parent.reload();
    await parent.getByRole("button", { name: "Approve", exact: true }).click();
    await confirmPinIfAsked(parent);
    await expect(parent.getByText("Submission approved. Points were awarded once and cannot be edited or reset.")).toBeVisible();
    await expect(parent.getByText("Household points earned: 20")).toBeVisible();
    await expect(parent.getByText("20 points awarded")).toBeVisible();
    expect(sql(`SELECT coalesce(sum(points_awarded),0) FROM public.points_ledger WHERE household_id = '${HOUSEHOLD}'`)).toBe("20");

    await parent.getByRole("listitem").filter({ hasText: "Hang the stockings carefully" }).getByRole("button", { name: "Edit" }).click();
    await parent.locator("#edit-mission-points").fill("30");
    await parent.getByRole("button", { name: "Save mission" }).click();
    await expect(parent.getByText("Mission updated.")).toBeVisible();
    await expect(parent.getByText("Household points earned: 20")).toBeVisible();
    await expect(parent.getByText("20 points awarded")).toBeVisible();
    expect(sql(`SELECT points_awarded FROM public.points_ledger WHERE household_id = '${HOUSEHOLD}'`)).toBe("20");

    const forged = await parentContext.request.post("/api/parent/missions/assign", {
      headers: { origin: SITE, "content-type": "application/json" },
      data: {
        householdId: HOUSEHOLD,
        missionId: "00000000-0000-4000-8000-000000000099",
        childId: "00000000-0000-4000-8000-000000000098",
      },
    });
    expect(forged.status()).toBeGreaterThanOrEqual(400);

    await parent.evaluate(() => {
      localStorage.setItem("jinglebuddy.prototype.v1", JSON.stringify({
        missions: [{ title: "Prototype mission" }],
        ledger: [{ points: 999 }],
      }));
    });
    await parent.reload();
    await expect(parent.getByText("Prototype mission")).toHaveCount(0);
    await expect(parent.getByText("Hang the stockings carefully", { exact: true })).toBeVisible();
    await expect(parent.getByText("Household points earned: 20")).toBeVisible();
    await expect.poll(() => parent.evaluate(() => localStorage.getItem("jinglebuddy.prototype.v1"))).toBeNull();

    await parentContext.close();
    await kidContext.close();
  });

  test("shows loading, empty, error, offline, and stale review states", async ({ browser }) => {
    bootstrap("reset");
    bootstrap("seed");

    const firstContext = await browser.newContext();
    const secondContext = await browser.newContext();
    const kidContext = await browser.newContext();
    const first = await firstContext.newPage();
    const second = await secondContext.newPage();
    const kid = await kidContext.newPage();
    await pairAndSetPin(first);

    await expect(first.getByText("No household missions yet.")).toBeVisible();

    await first.route("**/api/parent/missions?*", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({ status: 503, json: { error: "Missions temporarily unavailable." } });
        return;
      }
      await route.continue();
    });
    await first.reload();
    await expect(first.getByRole("alert").filter({ hasText: "Missions temporarily unavailable." })).toBeVisible();
    await first.unroute("**/api/parent/missions?*");
    await first.getByRole("button", { name: "Retry loading missions" }).click();
    await expect(first.getByText("No household missions yet.")).toBeVisible();

    await first.route("**/api/parent/missions?*", async (route) => {
      if (route.request().method() === "GET") {
        await route.abort("failed");
        return;
      }
      await route.continue();
    });
    await first.reload();
    await expect(first.getByRole("alert").filter({ hasText: "You appear to be offline. Missions will reload when the connection returns." })).toBeVisible();
    await first.unroute("**/api/parent/missions?*");
    await first.getByRole("button", { name: "Retry when online" }).click();
    await expect(first.getByText("No household missions yet.")).toBeVisible();

    await pairKid(first, kid);
    await first.getByLabel("New mission title").fill("Set the table");
    await first.getByRole("button", { name: "Create mission" }).click();
    await first.getByLabel("Mission to assign").selectOption({ label: "Set the table (15 pts)" });
    await first.getByLabel("Child", { exact: true }).selectOption({ label: "Snowflake" });
    await first.getByRole("button", { name: "Assign" }).click();
    await kid.getByRole("button", { name: "Snowflake" }).click();
    await kid.getByRole("button", { name: "Done!" }).click();

    await signIn(second);
    await second.getByLabel("Device name").fill("Office tablet");
    await second.getByRole("button", { name: "Create pairing request" }).click();
    const secondRequestId = await second.getByLabel("Request ID").inputValue();
    const secondToken = await second.getByLabel("One-time pairing token").inputValue();
    await first.getByRole("tab", { name: /^Devices/ }).click();
    await first.locator("#approval-request-id").fill(secondRequestId);
    await first.locator("#approval-token").fill(secondToken);
    await first.getByRole("button", { name: "Approve parent device" }).click();
    await confirmPinIfAsked(first);
    await second.getByRole("button", { name: "Check approval and finish pairing" }).click();
    await expect(second.getByText("Set the table · Snowflake")).toBeVisible();

    await first.reload();
    await first.getByRole("button", { name: "Approve", exact: true }).click();
    await confirmPinIfAsked(first);
    await expect(first.getByText("Household points earned: 15")).toBeVisible();

    await second.getByRole("button", { name: "Approve", exact: true }).click();
    await confirmPinIfAsked(second);
    await expect(second.getByText("This submission was already reviewed. The latest household state is shown. Points were not awarded again.")).toBeVisible();
    await expect(second.getByText("No submissions are waiting for review.")).toBeVisible();
    await expect(second.getByText("Household points earned: 15")).toBeVisible();
    expect(sql(`SELECT count(*) FROM public.points_ledger WHERE household_id = '${HOUSEHOLD}'`)).toBe("1");

    await first.route("**/api/parent/missions/review", async (route) => {
      await route.abort("failed");
    });
    await kid.reload();
    await kid.getByRole("button", { name: "Snowflake" }).click();
    // Approved missions stay complete; create a second mission for the network-failure path.
    await first.unroute("**/api/parent/missions/review");
    await first.getByLabel("New mission title").fill("Feed the reindeer");
    await first.getByRole("button", { name: "Create mission" }).click();
    await first.getByLabel("Mission to assign").selectOption({ label: "Feed the reindeer (15 pts)" });
    await first.getByLabel("Child", { exact: true }).selectOption({ label: "Snowflake" });
    await first.getByRole("button", { name: "Assign" }).click();
    await kid.reload();
    await kid.getByRole("button", { name: "Snowflake" }).click();
    await kid.getByRole("button", { name: "Done!" }).click();
    await first.reload();
    await first.route("**/api/parent/missions/review", async (route) => {
      await route.abort("failed");
    });
    await first.getByRole("button", { name: "Approve", exact: true }).click();
    await confirmPinIfAsked(first);
    await expect(first.getByRole("alert").filter({ hasText: "You appear to be offline. Check the connection and try again." })).toBeVisible();
    await expect(first.getByText("Feed the reindeer · Snowflake")).toBeVisible();

    await firstContext.close();
    await secondContext.close();
    await kidContext.close();
  });
});
