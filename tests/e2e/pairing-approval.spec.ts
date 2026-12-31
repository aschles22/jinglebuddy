import { expect, test } from "@playwright/test";

test("the pairing approval page strips secrets and asks signed-out visitors to use a trusted device", async ({ page }) => {
  await page.goto("/parent/pair#v=1&m=kid&r=22222222-2222-4222-8222-222222222222&t=abcdefghijklmnopqrstuvwxyz0123456789ABCDE");
  await expect(page).toHaveURL(/\/parent\/pair$/);
  await expect(page.getByRole("heading", { name: /Sign in on a trusted parent device|Use a trusted parent device/ })).toBeVisible();
  await expect(page.getByText("abcdefghijklmnopqrstuvwxyz0123456789ABCDE")).toHaveCount(0);
});

test("the pairing approval page sets a no-referrer policy", async ({ request }) => {
  const response = await request.get("/parent/pair");
  expect(response.headers()["referrer-policy"]).toBe("no-referrer");
});
