import { expect, type Page, test } from "@playwright/test";

// Site construit avec les articles du dossier updates/, à côté de ce fichier.
test.use({ baseURL: "http://localhost:5312" });

const title = (page: Page) => page.getByRole("heading", { level: 2 });

for (const [device, viewport] of [
  ["ordinateur", { width: 1440, height: 820 }],
  ["petit ordinateur", { width: 840, height: 820 }],
  ["téléphone", { width: 390, height: 844 }],
] as const) {
  test.describe(device, () => {
    test.use({ viewport });

    test("l'article le plus récent, puis les autres", async ({ page }) => {
      await page.goto("/nouveautes");
      await expect(title(page)).toHaveText("comparer avant et après, zoom, et un mode par image");
      await expect(page.getByText("28 octobre 2026")).toBeVisible();
      await expect(page.getByRole("link", { name: "version suivante" })).toHaveCount(0);

      await page.getByRole("link", { name: "version précédente, 0.2" }).click();
      await expect(page).toHaveURL("/nouveautes/0.2");
      await expect(title(page)).toHaveText("tout télécharger d'un coup");
      const banner = page.getByRole("article").locator("img");
      expect(await banner.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(640);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

test("les flèches du clavier changent de version, sans dépasser les bouts", async ({ page }) => {
  await page.goto("/nouveautes/0.2");
  // La page écoute le clavier un instant après s'être affichée.
  await expect(async () => {
    await page.keyboard.press("ArrowLeft");
    await expect(page).toHaveURL("/nouveautes/0.0.1", { timeout: 500 });
  }).toPass();
  await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("les fondations");
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL("/nouveautes/0.2");
  await expect(title(page)).toHaveText("tout télécharger d'un coup");
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL("/nouveautes/0.3");
  await page.keyboard.press("ArrowRight");
  await expect(title(page)).toContainText("comparer");
});

test("un lien direct ouvre le bon article, avec sa liste technique repliée", async ({ page }) => {
  await page.goto("/nouveautes/0.0.1");
  await expect(title(page)).toHaveText("les fondations");
  const change = page.getByText("Squelette du monorepo");
  await expect(change).toBeHidden();
  await page.getByText("tous les changements").click();
  await expect(change).toBeVisible();
});

test("une version inconnue mène à la plus récente", async ({ page }) => {
  await page.goto("/nouveautes/9.9");
  await expect(page).toHaveURL("/nouveautes");
  await expect(title(page)).toContainText("comparer");
});
