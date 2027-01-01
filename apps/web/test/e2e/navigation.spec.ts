import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://localhost:5311" });

const LABELS = ["enregistrer", "compresser", "réglages", "soutenir", "nouveautés", "à propos"];

for (const [device, viewport] of [
  ["ordinateur", { width: 1440, height: 820 }],
  ["téléphone", { width: 390, height: 844 }],
] as const) {
  test.describe(device, () => {
    test.use({ viewport });

    test("une seule barre, et chaque onglet ouvre son écran", async ({ page }) => {
      await page.goto("/");
      await expect(page).toHaveURL("/compresser");
      const navigation = page.getByRole("navigation", { name: "écrans" });
      await expect(navigation).toHaveCount(1);
      for (const label of LABELS) {
        const tab = navigation.getByRole("link", { name: label });
        await tab.click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(label);
        await expect(tab).toHaveAttribute("aria-current", "page");
        await expect(tab).toBeInViewport({ ratio: 0.99 });
      }
    });

    test("un lien direct montre son onglet, même au bout de la barre", async ({ page }) => {
      await page.goto("/a-propos");
      await expect(page.getByRole("link", { name: "à propos" })).toBeInViewport({ ratio: 0.99 });
    });

    test("la page ne déborde pas en largeur", async ({ page }) => {
      await page.goto("/compresser");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

test("le thème suit celui du système", async ({ page }) => {
  await page.goto("/compresser");
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await background()).toBe("rgb(0, 0, 0)");
  await page.emulateMedia({ colorScheme: "light" });
  expect(await background()).toBe("rgb(255, 255, 255)");
});

test("aucune requête ne part vers un autre domaine", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    if (!/^(http:\/\/localhost:5311|data:|blob:)/.test(request.url())) outside.push(request.url());
  });
  await page.goto("/compresser", { waitUntil: "networkidle" });
  expect(outside).toEqual([]);
  expect(await page.evaluate(() => document.fonts.check("14px 'IBM Plex Mono'"))).toBe(true);
});
