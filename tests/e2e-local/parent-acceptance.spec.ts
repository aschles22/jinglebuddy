import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type Page } from "@playwright/test";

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
  const link = await waitForMagicLink();
  await page.goto(link);
  await expect(page).toHaveURL(new RegExp(`${SITE}/parent`));
  await expect(page.getByRole("heading", { name: "Parent home" })).toBeVisible();
}

async function createPairingRequest(page: Page, displayName: string) {
  await page.getByLabel("Device name").fill(displayName);
  await page.getByRole("button", { name: "Create pairing request" }).click();
  await expect(page.getByLabel("Request ID")).toBeVisible();
  return {
    requestId: await page.getByLabel("Request ID").inputValue(),
    token: await page.getByLabel("One-time pairing token").inputValue(),
  };
}

async function openParent(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  return { context, page };
}

test.describe("authenticated parent workspace", () => {
  test.beforeAll(() => {
    bootstrap("reset");
    bootstrap("seed");
  });

  test("two isolated browsers complete sign-in, pairing, PIN, recovery, and revocation", async ({ browser }) => {
    const first = await openParent(browser);
    const second = await openParent(browser);

    await signIn(first.page);
    await expect(first.page.getByRole("heading", { name: "Pair this parent device" })).toBeVisible();
    await expect(first.page.getByText("Prototype PIN: 1234")).toHaveCount(0);

    const firstPairing = await createPairingRequest(first.page, "Kitchen laptop");
    bootstrap("trust-device", firstPairing.requestId);
    await first.page.getByRole("button", { name: "Check approval and finish pairing" }).click();
    await first.page.getByRole("tab", { name: /^Devices/ }).click();
    await expect(first.page.getByRole("heading", { name: "Trusted parent devices" })).toBeVisible();
    await expect(first.page.getByRole("heading", { name: "Set a parent PIN" })).toBeVisible();
    await expect(first.page.getByLabel("New PIN")).toBeVisible();
    await expect(first.page.getByRole("button", { name: "Save parent PIN" })).toBeVisible();
    await expect(first.page.getByLabel("Enter PIN to confirm a step-up")).toHaveCount(0);

    await first.page.locator("#approval-request-id").fill("00000000-0000-4000-8000-000000000099");
    await first.page.locator("#approval-token").fill("token-value-long-enough");
    await first.page.getByRole("button", { name: "Approve parent device" }).click();
    await expect(first.page.getByRole("dialog", { name: "Confirm parent PIN" })).toBeVisible();
    await expect(first.page.getByText("This action needs a parent PIN. Set one first, then continue.")).toBeVisible();
    await first.page.getByRole("button", { name: "Set a parent PIN" }).click();

    await first.page.getByLabel("New PIN").fill("246802");
    await first.page.getByLabel("Confirm PIN").fill("246802");
    await first.page.getByRole("button", { name: "Save parent PIN" }).click();
    await expect(first.page.getByText("Parent PIN is set for this adult account.")).toBeVisible();
    await expect(first.page.getByRole("heading", { name: "Set a parent PIN" })).toHaveCount(0);

    await signIn(second.page);
    await expect(second.page.getByRole("heading", { name: "Parent home" })).toBeVisible();
    await expect(first.page.getByRole("heading", { name: "Parent home" })).toBeVisible();

    const secondPairing = await createPairingRequest(second.page, "Office tablet");
    await first.page.locator("#approval-request-id").fill(secondPairing.requestId);
    await first.page.locator("#approval-token").fill(secondPairing.token);
    await first.page.getByRole("button", { name: "Approve parent device" }).click();
    await expect(first.page.getByRole("dialog", { name: "Confirm parent PIN" })).toBeVisible();
    await first.page.getByRole("textbox", { name: "Parent PIN" }).fill("246802");
    await first.page.getByRole("button", { name: "Verify PIN and continue" }).click();
    await expect(first.page.getByText("Parent device approved.")).toBeVisible();
    await first.page.getByRole("tab", { name: /^Notifications/ }).click();
    await expect(first.page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    await second.page.getByRole("button", { name: "Check approval and finish pairing" }).click();
    await second.page.getByRole("tab", { name: /^Devices/ }).click();
    await expect(second.page.getByRole("heading", { name: "Trusted parent devices" })).toBeVisible();

    await first.page.getByRole("link", { name: "Forgot parent PIN?" }).click();
    await expect(first.page).toHaveURL(/\/parent\/recovery/);
    await first.page.getByRole("button", { name: "Start recovery" }).click();
    await expect(first.page.getByText("Request is waiting for approval")).toBeVisible();

    await signIn(second.page);
    await second.page.goto("/parent/recovery?mode=approve");
    await expect(second.page.getByText(/Parent PIN recovery requested/)).toBeVisible({ timeout: 15_000 });
    await second.page.getByRole("button", { name: "Approve this request" }).click();
    await second.page.getByLabel("Parent PIN").fill("246802");
    await second.page.getByRole("button", { name: "Verify PIN and approve" }).click();
    await expect(second.page.getByText("Approval recorded.")).toBeVisible();

    await expect(first.page.getByText("Approved on your other device. Choose a new PIN.")).toBeVisible({ timeout: 15_000 });
    await first.page.getByLabel("New PIN (6–12 digits)").fill("864209");
    await first.page.getByLabel("Confirm new PIN").fill("864209");
    await first.page.getByRole("button", { name: "Replace parent PIN" }).click();
    await expect(first.page.getByText("The parent PIN was replaced.")).toBeVisible();

    await first.page.goto("/parent");
    await first.page.getByLabel("New mission title").fill("Hang the stockings");
    await first.page.getByRole("button", { name: "Create mission" }).click();
    await expect(first.page.getByText("Mission created.")).toBeVisible();
    await expect(first.page.getByText("Hang the stockings", { exact: true })).toBeVisible();

    await first.page.getByRole("tab", { name: /^Devices/ }).click();
    first.page.once("dialog", (dialog) => dialog.accept());
    await first.page.getByRole("listitem").filter({ hasText: "Office tablet" }).getByRole("button", { name: "Revoke access" }).click();
    await expect(first.page.getByRole("dialog", { name: "Confirm parent PIN" })).toBeVisible();
    await first.page.getByRole("textbox", { name: "Parent PIN" }).fill("864209");
    await first.page.getByRole("button", { name: "Verify PIN and continue" }).click();
    await expect(first.page.getByText("Device access revoked.")).toBeVisible();

    await second.page.goto("/parent");
    await expect(second.page).toHaveURL(/\/sign-in\?next=/);
    await expect(second.page.getByRole("heading", { name: "Parent sign-in" })).toBeVisible();
    await first.page.goto("/parent");
    await first.page.getByRole("tab", { name: /^Devices/ }).click();
    await expect(first.page.getByRole("heading", { name: "Trusted parent devices" })).toBeVisible();

    await first.page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(first.page).toHaveURL(/\/sign-in/);
    await signIn(first.page);
    await first.page.getByRole("tab", { name: /^Devices/ }).click();
    await expect(first.page.getByRole("heading", { name: "Trusted parent devices" })).toBeVisible();
    await expect(first.page.getByRole("heading", { name: "Pair this parent device" })).toHaveCount(0);

    first.page.once("dialog", (dialog) => dialog.accept());
    await first.page.getByRole("button", { name: "Sign out everywhere" }).click();
    await expect(first.page).toHaveURL(/\/sign-in/);
    await signIn(first.page);
    await first.page.getByRole("tab", { name: /^Devices/ }).click();
    await expect(first.page.getByRole("heading", { name: "Trusted parent devices" })).toBeVisible();

    await signIn(second.page);
    await expect(second.page.getByRole("heading", { name: "Pair this parent device" })).toBeVisible();

    await first.context.close();
    await second.context.close();
  });

  test("localhost pairing requests succeed with the default local Origin allowlist", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });
    await page.waitForTimeout(1_100);
    await page.goto("http://localhost:3000/sign-in");
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    const link = await waitForMagicLink();
    await page.goto(link);
    await expect(page.getByRole("heading", { name: "Parent home" })).toBeVisible();
    await page.getByLabel("Device name").fill("Localhost browser");
    await page.getByRole("button", { name: "Create pairing request" }).click();
    await expect(page.getByLabel("Request ID")).toBeVisible();
    await context.close();
  });

  test("unpaired Kid Mode shows pairing only", async ({ page }) => {
    await page.goto("/kid");
    await expect(page.getByRole("heading", { name: "Pair this device" })).toBeVisible();
    await expect(page.getByText("Who is playing?")).toHaveCount(0);
    await expect(page.getByText("North Pole Adventure")).toHaveCount(0);
    await expect(page.getByText("Sparkle Elf")).toHaveCount(0);
  });
});
