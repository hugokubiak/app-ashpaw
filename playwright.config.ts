import { defineConfig, devices } from "@playwright/test";

// Les parcours portent le suffixe .spec.ts, les tests Vitest le suffixe .test.ts.
export default defineConfig({
  testDir: ".",
  testMatch: ["packages/*/test/**/*.spec.ts", "apps/*/test/**/*.spec.ts"],
  forbidOnly: process.env["CI"] !== undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  webServer: [
    {
      // Banc d'essai du moteur.
      command: "npx vite --config packages/core/test/engine/browser/vite.config.ts",
      url: "http://localhost:5310/test/engine/browser/harness/index.html",
      reuseExistingServer: false,
    },
    {
      // Le site, tel qu'il est construit.
      command: "npm run build && npm run preview -w apps/web -- --port 5311 --strictPort",
      url: "http://localhost:5311",
      reuseExistingServer: false,
    },
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
