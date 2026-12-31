import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

const MAIL = "http://127.0.0.1:54324";
const SITE = "http://127.0.0.1:3000";

function bootstrap(...args: string[]) {
  execFileSync(process.execPath, ["scripts/local/bootstrap.mjs", ...args], {
    encoding: "utf8",
    stdio: "pipe",
  });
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

test.describe("cross-device mission loop", () => {
  test("parent assign, child submit, redo, approve, and revoked device", async ({ browser }) => {
    bootstrap("reset");
    bootstrap("seed");

    const parentContext = await browser.newContext();
    const kidContext = await browser.newContext();
    const parent = await parentContext.newPage();
    const kid = await kidContext.newPage();

    await signIn(parent);
    await parent.getByLabel("Device name").fill("Kitchen laptop");
    await parent.getByRole("button", { name: "Create pairing request" }).click();
    const parentRequestId = await parent.getByLabel("Request ID").inputValue();
    bootstrap("trust-device", parentRequestId);
    await parent.getByRole("button", { name: "Check approval and finish pairing" }).click();
    await parent.getByRole("tab", { name: /^Devices/ }).click();
    await expect(parent.getByRole("heading", { name: "Trusted parent devices" })).toBeVisible();

    await parent.getByLabel("New PIN").fill("246802");
    await parent.getByLabel("Confirm PIN").fill("246802");
    await parent.getByRole("button", { name: "Save parent PIN" }).click();
    await expect(parent.getByText("Parent PIN is set for this adult account.")).toBeVisible();
    await expect(parent.getByLabel("Enter PIN to confirm a step-up")).toHaveCount(0);

    await kid.goto("/kid");
    await kid.getByLabel("Device name").fill("Snowflake tablet");
    await kid.getByRole("button", { name: "Create pairing request" }).click();
    await expect(kid.getByText("Request ID (fallback)")).toBeVisible();
    const kidRequestId = await kid.locator("input[readonly]").nth(0).inputValue();
    const kidToken = await kid.locator("input[readonly]").nth(1).inputValue();

    await parent.getByLabel("Child request ID").fill(kidRequestId);
    await parent.getByLabel("Child pairing token").fill(kidToken);
    await parent.getByRole("button", { name: "Review child device" }).click();
    await expect(parent.getByRole("heading", { name: "Pending device registrations" })).toBeVisible();
    await expect(parent.getByRole("listitem").filter({ hasText: "Snowflake tablet" }).filter({ hasText: "Waiting for approval" })).toBeVisible();
    await parent.getByRole("button", { name: "Approve child device" }).click();
    await expect(parent.getByRole("dialog", { name: "Confirm parent PIN" })).toBeVisible();
    await parent.getByRole("textbox", { name: "Parent PIN" }).fill("246802");
    await parent.getByRole("button", { name: "Verify PIN and continue" }).click();
    await expect(parent.getByText("Child device approved. The child device can now finish pairing.")).toBeVisible();
    await expect(parent.getByText("Approved, waiting for the device to finish pairing")).toBeVisible();

    await kid.getByRole("button", { name: "Check if approved" }).click();
    await expect(kid.getByRole("button", { name: "Snowflake" })).toBeVisible();
    await expect(kid.getByText("Who is playing?")).toBeVisible();

    const householdId = "11111111-1111-4111-8111-111111111111";
    const kidParentList = await kidContext.request.get(`/api/parent/missions?householdId=${householdId}`, {
      headers: { origin: SITE },
    });
    expect(kidParentList.status()).toBeGreaterThanOrEqual(401);
    const kidParentCreate = await kidContext.request.post("/api/parent/missions", {
      headers: { origin: SITE, "content-type": "application/json" },
      data: { householdId, title: "Kid cannot create", points: 5 },
    });
    expect(kidParentCreate.status()).toBeGreaterThanOrEqual(401);
    const kidParentReview = await kidContext.request.post("/api/parent/missions/review", {
      headers: { origin: SITE, "content-type": "application/json" },
      data: { householdId, submissionId: householdId, action: "approve" },
    });
    expect(kidParentReview.status()).toBeGreaterThanOrEqual(401);

    await parent.getByRole("tab", { name: /^Missions/ }).click();
    await expect(parent.getByText("No household missions yet.")).toBeVisible();
    await parent.getByLabel("New mission title").fill("Hang the stockings");
    await parent.getByRole("button", { name: "Create mission" }).click();
    await expect(parent.getByText("Mission created.")).toBeVisible();
    await parent.getByLabel("Mission to assign").selectOption({ label: "Hang the stockings (15 pts)" });
    await parent.getByLabel("Child", { exact: true }).selectOption({ label: "Snowflake" });
    await parent.getByRole("button", { name: "Assign" }).click();
    await expect(parent.getByText("Mission assigned.")).toBeVisible();

    await kid.getByRole("button", { name: "Snowflake" }).click();
    await expect(kid.getByText("Hang the stockings · 15 points")).toBeVisible({ timeout: 10_000 });
    await kid.getByRole("button", { name: "Done!" }).click();
    await expect(kid.getByText("Waiting for Grown-Up Check.")).toBeVisible();

    await parent.reload();
    await expect(parent.getByText("Hang the stockings · Snowflake")).toBeVisible();
    await parent.getByRole("button", { name: "Request redo" }).click();
    await expect(parent.getByText("Redo requested. No points were awarded.")).toBeVisible();
    await expect(parent.getByText("Household points earned: 0")).toBeVisible();

    await kid.reload();
    await kid.getByRole("button", { name: "Snowflake" }).click();
    await expect(kid.getByText("Give it one more try. You can do it!")).toBeVisible();
    await kid.getByRole("button", { name: "Done!" }).click();
    await expect(kid.getByText("Waiting for Grown-Up Check.")).toBeVisible();

    await parent.reload();
    await parent.getByRole("button", { name: "Approve", exact: true }).click();
    const approveDialog = parent.getByRole("dialog", { name: "Confirm parent PIN" });
    if (await approveDialog.isVisible().catch(() => false)) {
      await parent.getByRole("textbox", { name: "Parent PIN" }).fill("246802");
      await parent.getByRole("button", { name: "Verify PIN and continue" }).click();
    }
    await expect(parent.getByText("Submission approved. Points were awarded once and cannot be edited or reset.")).toBeVisible();
    await expect(parent.getByText("Household points earned: 15")).toBeVisible();
    await expect(parent.getByText("15 points awarded")).toBeVisible();

    await kid.reload();
    await kid.getByRole("button", { name: "Snowflake" }).click();
    await expect(kid.getByText("15 points")).toBeVisible();
    await expect(kid.getByText("Family points: 15")).toBeVisible();
    await expect(kid.getByText("Hang the stockings · 15 points")).toHaveCount(0);

    await parent.getByRole("tab", { name: /^Devices/ }).click();
    parent.once("dialog", (dialog) => dialog.accept());
    await parent.getByRole("heading", { name: "Child devices" }).locator("xpath=ancestor::section").getByRole("listitem").filter({ hasText: "Snowflake tablet" }).getByRole("button", { name: "Revoke access" }).click();
    await expect(parent.getByText("Device access revoked.")).toBeVisible();

    await kid.reload();
    await expect(kid.getByRole("heading", { name: "This device was disconnected" })).toBeVisible();
    await expect(kid.getByText("Who is playing?")).toHaveCount(0);

    const unpaired = await kidContext.request.post("/api/kid/missions", {
      headers: { origin: SITE },
    });
    expect(unpaired.status()).toBe(401);

    await parentContext.close();
    await kidContext.close();
  });
});
