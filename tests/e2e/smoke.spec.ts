import { expect, test } from "@playwright/test";

test("home page opens the adult sign-in flow", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "For Grown-Ups" }).click();
  await expect(page.getByRole("heading", { name: "Parent sign-in" })).toBeVisible();
});

test("legacy prototype localStorage is cleared and not rewritten", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("jinglebuddy.prototype.v1", JSON.stringify({
      missions: [],
      ledger: [],
      unlocked: [],
      unlockedGate: false,
      savedAt: "2026-12-01T00:00:00.000Z",
    }));
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("jinglebuddy.prototype.v1"))).toBeNull();
});

test("parent progress prototype is no longer presented as authenticated parent functionality", async ({ page }) => {
  await page.goto("/parent");
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await expect(page.getByRole("heading", { name: "Parent sign-in" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Parent Dashboard" })).toHaveCount(0);
});

test("landing page fits 320px and only shows approved destinations", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "For Grown-Ups" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Kid Mode", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /About/i })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("landing links are keyboard reachable in reading order", async ({ page }) => {
  await page.goto("/");
  const grownUps = page.getByRole("link", { name: "For Grown-Ups" });
  const kidMode = page.getByRole("link", { name: "Kid Mode", exact: true });
  await page.keyboard.press("Tab");
  await expect(grownUps).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(kidMode).toBeFocused();
});

for (const [width, roomImage] of [[1280, "room-landscape.jpeg"], [320, "room-portrait.jpeg"]] as const) {
  test(`landing artwork loads at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const room = page.locator("main picture img");
    await expect.poll(() => room.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await expect.poll(() => room.evaluate((image: HTMLImageElement) => image.currentSrc)).toContain(roomImage);
    const gifts = page.locator("nav img");
    await expect(gifts).toHaveCount(2);
    await expect.poll(() => gifts.evaluateAll((images: HTMLImageElement[]) => images.every((image) => image.complete && image.naturalWidth > 0))).toBe(true);
  });
}
