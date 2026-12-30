import { expect, test } from "@playwright/test";

test("mission management is not exposed until an adult session and paired parent device are verified", async ({ page }) => {
  await page.goto("/parent");
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await expect(page.getByRole("heading", { name: "Parent sign-in" })).toBeVisible();
  await expect(page.getByLabel("Mission name")).toHaveCount(0);
  await expect(page.getByText("Parent Device Management")).toHaveCount(0);
});
