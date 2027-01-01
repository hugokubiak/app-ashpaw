import { defineConfig, devices } from "@playwright/test";

const UPDATES_SITE = "--mode updates --outDir node_modules/.cache/site-updates";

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
      url: "http://localhost:5310/packages/core/test/engine/browser/harness/index.html",
      reuseExistingServer: false,
    },
    {
      // Le site, tel qu'il est construit.
      command: "npm run build && npm run preview -w apps/web -- --port 5311 --strictPort",
      url: "http://localhost:5311",
      reuseExistingServer: false,
    },
    {
      // Le site avec des articles de test. Construit à part, pour ne jamais être mis en ligne. Son
      // mode le distingue du précédent, que Vite prendrait sinon pour un doublon.
      command: [
        "npx tsc -b packages/core",
        `npm run build -w apps/web -- ${UPDATES_SITE}`,
        `npm run preview -w apps/web -- ${UPDATES_SITE} --port 5312 --strictPort`,
      ].join(" && "),
      env: { UPDATES_DIR: "test/e2e/updates" },
      url: "http://localhost:5312",
      reuseExistingServer: false,
    },
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        // Par défaut, Firefox ouvre dans un onglet un WebP qu'il vient d'enregistrer, et Playwright
        // ne voit alors pas de téléchargement.
        launchOptions: {
          firefoxUserPrefs: { "browser.download.viewableInternally.enabledTypes": "" },
        },
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
