import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e-local",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  use: {
    baseURL: "http://127.0.0.1:3000",
    storageState: undefined,
  },
});
