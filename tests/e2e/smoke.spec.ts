import { expect, test } from "@playwright/test";

for (const [link, heading] of [
  ["Parent Dashboard", "Parent Dashboard"],
  ["Kid Mode", "Kid Mode"],
]) {
  test(`home page opens ${link}`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  });
}
