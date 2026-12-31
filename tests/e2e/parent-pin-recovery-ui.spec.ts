import { expect, test, type Browser, type Page } from "@playwright/test";

const householdId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();

async function openRecovery(browser: Browser, mode: "request" | "approve") {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route("**/api/parent/households", async (route) => {
    await route.fulfill({ status: 200, json: { households: [{ householdId, label: "Household 1" }] } });
  });
  await page.goto(`/parent/recovery?mode=${mode}`);
  await expect(page.getByRole("heading", { name: "Recover parent PIN" })).toBeVisible();
  return { context, page };
}

test("two isolated parent-device UIs complete the recovery journey without exposing a recovery secret", async ({ browser }) => {
  let approved = false;
  let completed = false;

  const requester = await openRecovery(browser, "request");
  const approver = await openRecovery(browser, "approve");

  const installApi = async (page: Page, device: "requester" | "approver") => {
    await page.route("**/api/parent/pin/recovery/**", async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      if (route.request().method() === "POST" && path.endsWith("/request")) {
        await route.fulfill({ status: 201, json: { requestId, expiresAt, approvalRequiredOnAnotherTrustedDevice: true } });
        return;
      }
      if (route.request().method() === "POST" && path.endsWith("/approve")) {
        approved = true;
        await route.fulfill({ status: 200, json: { approved: true } });
        return;
      }
      if (route.request().method() === "POST" && path.endsWith("/complete")) {
        expect(route.request().postDataJSON()).toEqual({ householdId, pin: "864209" });
        completed = true;
        await route.fulfill({ status: 200, json: { configured: true, recovered: true } });
        return;
      }
      if (route.request().method() === "POST" && path.endsWith("/cancel")) {
        await route.fulfill({ status: 200, json: { cancelled: true } });
        return;
      }
      if (route.request().method() === "GET" && path.endsWith("/requests")) {
        await route.fulfill({
          status: 200,
          json: { requests: device === "approver" ? (approved ? [] : [{ requestId, createdAt: new Date().toISOString(), expiresAt, requestingDeviceName: "Living room tablet" }]) : [] },
        });
        return;
      }
      if (route.request().method() === "GET" && path.endsWith("/notifications")) {
        await route.fulfill({
          status: 200,
          json: { notifications: device === "requester" && approved ? [{ event: "approved", requestId, occurredAt: new Date().toISOString() }] : [] },
        });
        return;
      }
      await route.continue();
    });
  };

  await installApi(requester.page, "requester");
  await installApi(approver.page, "approver");

  await requester.page.getByRole("button", { name: "Start recovery" }).click();
  await expect(requester.page.getByText("Request is waiting for approval")).toBeVisible();

  await expect(approver.page.getByText(/Parent PIN recovery requested from Living room tablet/)).toBeVisible({ timeout: 15_000 });
  await expect(approver.page.getByRole("link", { name: "Sign in again with a magic link" })).toBeVisible();
  await approver.page.getByRole("button", { name: "Approve this request" }).click();

  await expect(requester.page.getByText("Approved on your other device. Choose a new PIN.")).toBeVisible({ timeout: 10_000 });
  await requester.page.getByLabel("New PIN (6–12 digits)").fill("864209");
  await requester.page.getByLabel("Confirm new PIN").fill("864209");
  await requester.page.getByRole("button", { name: "Replace parent PIN" }).click();

  await expect(requester.page.getByRole("status").filter({ hasText: "The parent PIN was replaced" })).toBeVisible();
  expect(completed).toBe(true);
  expect(JSON.stringify(await requester.page.locator("body").innerText())).not.toContain("recovery token");
  expect(JSON.stringify(await approver.page.locator("body").innerText())).not.toContain("recovery token");

  await requester.context.close();
  await approver.context.close();
});


test("Forgot parent PIN navigates immediately without a prototype PIN gate", async ({ page }) => {
  await page.route("**/api/parent/households", async (route) => {
    await route.fulfill({ status: 401, json: { error: "A valid adult sign-in is required." } });
  });

  await page.goto("/sign-in");
  await expect(page.getByLabel("Email address")).toBeVisible();
  await page.getByRole("link", { name: "Forgot parent PIN?" }).click();

  await expect.poll(() => new URL(page.url()).pathname).toBe("/parent/recovery");
  await expect(page.getByRole("heading", { name: "Recover parent PIN" })).toBeVisible();
  await expect(page.getByLabel("Adult account email")).toBeVisible();
  await expect(page.getByLabel("Parent PIN")).toHaveCount(0);
  await expect(page.getByText("Prototype PIN: 1234")).toHaveCount(0);
});

test("the recovery page never shows the retired prototype PIN gate", async ({ page }) => {
  await page.goto("/parent/recovery");
  await expect(page.getByRole("heading", { name: "Recover parent PIN" })).toBeVisible();
  await expect(page.getByText("Grown-ups only")).toHaveCount(0);
  await expect(page.getByText("Prototype PIN: 1234")).toHaveCount(0);
  await expect(page.getByLabel("Parent PIN")).toHaveCount(0);
});

test("recovery discovers household context without displaying a UUID input", async ({ page }) => {
  await page.route("**/api/parent/households", async (route) => {
    await route.fulfill({ status: 200, json: { households: [{ householdId, label: "Household 1" }] } });
  });

  await page.goto("/parent/recovery");
  await expect(page.getByRole("heading", { name: "Recover parent PIN" })).toBeVisible();
  await expect(page.getByText("Household access was resolved from your authenticated adult account.")).toBeVisible();
  await expect(page.getByLabel("Household ID")).toHaveCount(0);
  await expect(page.getByPlaceholder("Household UUID")).toHaveCount(0);
});
