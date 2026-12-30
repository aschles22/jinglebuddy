import { expect, test } from "@playwright/test";

test("the FAQ remains available without opening the authenticated parent workspace", async ({ page }) => {
  await page.goto("/faq");
  await expect(page.getByRole("heading", { name: "Help & FAQ" })).toBeVisible();
  const answer = page.getByText("It is designed with children of about 4 to 10 in mind.");
  await expect(answer).toBeHidden();
  await page.getByText("What ages is it for?").press("Enter");
  await expect(answer).toBeVisible();
});
