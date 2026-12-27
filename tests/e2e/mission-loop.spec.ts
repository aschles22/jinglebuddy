import { expect, test, type Page } from "@playwright/test";

async function unlock(page: Page) {
  await page.getByLabel("Parent PIN").fill("1234");
  await page.getByRole("button", { name: "Unlock" }).click();
}

test("assign, complete, approve and unlock", async ({ page }) => {
  await page.goto("/parent");
  await unlock(page);
  await page.getByLabel("Mission name").fill("Tidy your toys");
  await page.getByLabel("Points", { exact: true }).fill("100");
  await page.getByRole("button", { name: "Add mission" }).click();
  await page.getByLabel("Mission name").fill("Set the table");
  await page.getByLabel("Points", { exact: true }).fill("20");
  await page.getByRole("button", { name: "Add mission" }).click();

  // Use in-app links so the in-memory state is kept.
  await page.getByRole("button", { name: "Lock" }).click();
  await page.getByRole("link", { name: "Home" }).click();
  await page.getByRole("link", { name: "Kid Mode" }).click();
  await page.getByRole("button", { name: "Done!" }).first().click();
  await page.getByRole("button", { name: "Done!" }).click();
  await expect(page.getByText("Waiting for Grown-Up Check")).toHaveCount(2);

  await page.getByRole("link", { name: "Grown-ups" }).click();
  await unlock(page);
  await page.getByRole("button", { name: "Approve" }).first().click();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Reindeer Stables unlocked!")).toBeVisible();
  await expect(page.getByText("Family points: 120").filter({ visible: true })).toBeVisible();
});
