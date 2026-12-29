import { expect, test } from "@playwright/test";

test("a grown-up can open the FAQ from the PIN screen and read an answer", async ({ page }) => {
  await page.goto("/parent");
  await page.getByRole("link", { name: "Help & FAQ" }).click();
  await expect(page.getByRole("heading", { name: "Help & FAQ" })).toBeVisible();

  const answer = page.getByText("It is designed with children of about 4 to 10 in mind.");
  await expect(answer).toBeHidden();
  await page.getByText("What ages is it for?").press("Enter");
  await expect(answer).toBeVisible();
});
