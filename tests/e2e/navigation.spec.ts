import { expect, test } from "@playwright/test";

test.describe("local navigation stability", () => {
  test("homepage stays put when left idle", async ({ page }) => {
    const documentRequests: string[] = [];
    page.on("request", (request) => {
      if (request.resourceType() === "document") documentRequests.push(request.url());
    });

    await page.goto("/");
    await expect(page.getByRole("link", { name: "For Grown-Ups" })).toBeVisible();
    await page.waitForTimeout(3000);
    await expect(page).toHaveURL(/\/$/);
    expect(documentRequests).toHaveLength(1);
  });

  test("Kid Mode stays put when left idle", async ({ page }) => {
    const documentRequests: string[] = [];
    page.on("request", (request) => {
      if (request.resourceType() === "document") documentRequests.push(request.url());
    });

    await page.goto("/kid");
    await expect(page.getByRole("heading", { name: "★ Kid Mode ★" })).toBeVisible();
    await page.waitForTimeout(3000);
    await expect(page).toHaveURL(/\/kid$/);
    expect(documentRequests).toHaveLength(1);
  });

  test("a signed-out parent visit redirects to sign-in once and remains stable", async ({ page }) => {
    const documentRequests: string[] = [];
    page.on("request", (request) => {
      if (request.resourceType() === "document") documentRequests.push(new URL(request.url()).pathname);
    });

    await page.goto("/parent");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fparent/);
    await expect(page.getByRole("heading", { name: "Parent sign-in" })).toBeVisible();
    await page.waitForTimeout(3000);
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fparent/);
    expect(documentRequests.filter((path) => path === "/parent" || path === "/sign-in")).toEqual([
      "/parent",
      "/sign-in",
    ]);
  });

  test("an unused homepage auth code is sent through the callback instead of remaining on /", async ({ page }) => {
    await page.goto("/?code=unused-local-code");
    await expect(page).not.toHaveURL(/\/\?code=/);
    await expect(page).toHaveURL(/\/(auth\/callback|sign-in)/);
  });
});
