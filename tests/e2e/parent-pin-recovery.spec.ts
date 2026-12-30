import { expect, test } from "@playwright/test";

test("parent PIN recovery request polling rejects invalid household selectors", async ({ request }) => {
  const response = await request.get(
    "/api/parent/pin/recovery/requests?householdId=not-a-uuid",
  );
  expect(response.status()).toBe(400);
  await expect(response.json()).resolves.toMatchObject({
    error: "A valid householdId is required.",
  });
});

test("household recovery notification polling rejects invalid household selectors", async ({ request }) => {
  const response = await request.get(
    "/api/parent/pin/recovery/notifications?householdId=not-a-uuid",
  );
  expect(response.status()).toBe(400);
  await expect(response.json()).resolves.toMatchObject({
    error: "A valid householdId is required.",
  });
});
