import { expect, test } from "@playwright/test";

test("the parent workspace requires adult authentication rather than a client-only demo PIN", async ({ page }) => {
  await page.goto("/parent");
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await expect(page.getByRole("heading", { name: "Parent sign-in" })).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Parent PIN")).toHaveCount(0);
});
