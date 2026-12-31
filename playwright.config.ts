import { defineConfig, devices } from "@playwright/test";

// Les parcours portent le suffixe .spec.ts, les tests Vitest le suffixe .test.ts.
export default defineConfig({
  testDir: ".",
  testMatch: ["packages/*/test/**/*.spec.ts", "apps/*/test/**/*.spec.ts"],
  forbidOnly: process.env["CI"] !== undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
