import { expect, test, type Page } from "@playwright/test";

async function unlock(page: Page) {
  await page.getByLabel("Parent PIN").fill("1234");
  await page.getByRole("button", { name: "Unlock" }).click();
}

async function addMission(page: Page, title: string, points = "15") {
  await page.getByLabel("Mission name").fill(title);
  await page.getByLabel("Points", { exact: true }).fill(points);
  await page.getByRole("button", { name: "Add mission" }).click();
}

async function openKidMode(page: Page) {
  await page.getByRole("link", { name: "Kid Mode", exact: true }).click();
}

test("Kid Mode shows only the selected child and no adult controls", async ({ page }) => {
  await page.goto("/parent");
  await unlock(page);
  await addMission(page, "Elf only job");
  await openKidMode(page);

  await page.getByRole("button", { name: "Dasher 1" }).click();
  // The dashboard stays mounted but hidden, so only count what is on screen.
  const job = page.getByText("Elf only job").filter({ visible: true });
  await expect(job).toHaveCount(0);
  await page.getByRole("button", { name: "Sparkle Elf" }).click();
  await expect(job).toHaveCount(1);

  for (const name of ["Approve", "Edit", "Delete", "Add mission", "Start over"]) {
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  }
  // The only link a child can follow leads back to the PIN gate.
  await expect(page.getByRole("link").filter({ visible: true })).toHaveText(["🔑 Grown-ups"]);
});

test("leaving for Kid Mode locks the grown-up screens", async ({ page }) => {
  await page.goto("/parent");
  await unlock(page);
  await openKidMode(page);
  await page.getByRole("link", { name: "Grown-ups" }).click();
  await expect(page.getByRole("heading", { name: "Grown-ups only" })).toBeVisible();
});

test("a child can finish a mission with the keyboard", async ({ page }) => {
  await page.goto("/parent");
  await unlock(page);
  await addMission(page, "Set the table");
  await openKidMode(page);

  await page.getByRole("button", { name: "Sparkle Elf" }).press("Enter");
  await page.getByRole("button", { name: "Done!" }).press("Enter");
  await expect(page.getByText("Waiting for Grown-Up Check")).toBeVisible();
  // Focus stays with the child's missions instead of jumping to the top of the page.
  await expect(page.getByRole("heading", { name: "Sparkle Elf's missions" })).toBeFocused();
});

test("saved missions load in Kid Mode without page errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/parent");
  await unlock(page);
  await addMission(page, "Saved job");
  await page.goto("/kid");
  await page.getByRole("button", { name: "Sparkle Elf" }).click();
  await expect(page.getByText("Saved job")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the unlock celebration respects reduced motion and closes with Escape", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/parent");
  await unlock(page);
  await addMission(page, "Big job", "100");
  await addMission(page, "Small job", "20");
  await openKidMode(page);
  await page.getByRole("button", { name: "Sparkle Elf" }).click();
  await page.getByRole("button", { name: "Done!" }).first().click();
  await page.getByRole("button", { name: "Done!" }).click();
  await page.getByRole("link", { name: "Grown-ups" }).click();
  await unlock(page);
  await page.getByRole("button", { name: "Approve" }).first().click();
  await page.getByRole("button", { name: "Approve" }).click();

  const celebration = page.getByRole("status").filter({ hasText: "Reindeer Stables unlocked!" });
  await expect(celebration).toBeVisible();
  await expect(celebration).toHaveCSS("animation-name", "none");
  await page.keyboard.press("Escape");
  await expect(celebration).toBeHidden();
});
