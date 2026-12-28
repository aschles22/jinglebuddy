import { expect, test } from "@playwright/test";

for (const [link, heading] of [
  ["For Grown-Ups", "Grown-ups only"],
  ["Kid Mode", "Kid Mode"],
]) {
  test(`home page opens ${link}`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  });
}

test("parent progress survives a reload (ENG-004)", async ({ page }) => {
  await page.goto("/parent");
  // Unlock the parent gate with the prototype PIN.
  await page.getByLabel("Parent PIN").fill("1234");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByRole("heading", { name: "Parent Dashboard" })).toBeVisible();

  // Create and assign a mission.
  await page.getByLabel("Mission name").fill("Reload check mission");
  await page.getByRole("button", { name: "Add mission" }).click();
  await expect(page.getByText("Reload check mission")).toBeVisible();

  await page.reload();
  // A reload re-locks the gate (the PIN gate is client state); re-unlock.
  await page.getByLabel("Parent PIN").fill("1234");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText("Reload check mission")).toBeVisible();
});

test("landing page fits 320px and only shows approved destinations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");

  await expect(
    page.getByRole("link", { name: "For Grown-Ups" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Kid Mode", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /About/i })).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(320);
});

test("landing links are keyboard reachable in reading order", async ({
  page,
}) => {
  await page.goto("/");

  const grownUps = page.getByRole("link", { name: "For Grown-Ups" });
  const kidMode = page.getByRole("link", { name: "Kid Mode", exact: true });
  await page.keyboard.press("Tab");
  await expect(grownUps).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(kidMode).toBeFocused();
});

for (const [width, roomImage] of [
  [1280, "room-landscape.jpeg"],
  [320, "room-portrait.jpeg"],
] as const) {
  test(`landing artwork loads at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");

    const room = page.locator("main picture img");
    await expect
      .poll(() => room.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await expect
      .poll(() => room.evaluate((image: HTMLImageElement) => image.currentSrc))
      .toContain(roomImage);

    const gifts = page.locator("nav img");
    await expect(gifts).toHaveCount(2);
    await expect
      .poll(() =>
        gifts.evaluateAll((images: HTMLImageElement[]) =>
          images.every((image) => image.complete && image.naturalWidth > 0),
        ),
      )
      .toBe(true);
  });
}
