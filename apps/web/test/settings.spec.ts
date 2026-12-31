import { expect, test, type Page } from "@playwright/test";

test.use({ baseURL: "http://localhost:5311", colorScheme: "light" });

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const choose = (page: Page, group: string, choice: string) =>
  page.getByRole("radiogroup", { name: group }).getByText(choice, { exact: true }).click();
const chosen = (page: Page, group: string, choice: string) =>
  page.getByRole("radiogroup", { name: group }).getByRole("radio", { name: choice });

test("chaque réglage prend effet tout de suite et survit à un rechargement", async ({ page }) => {
  await page.goto("/reglages");
  await choose(page, "thème", "sombre");
  await expect.poll(() => background(page)).toBe("rgb(0, 0, 0)");

  await page.getByRole("link", { name: "compression" }).click();
  await expect(page).toHaveURL("/reglages/compression");
  await choose(page, "mode par défaut", "qualité");
  await choose(page, "GIF animés", "toujours continuer");
  await page.getByRole("switch").uncheck();

  await page.reload();
  await expect.poll(() => background(page)).toBe("rgb(0, 0, 0)");
  await expect(chosen(page, "mode par défaut", "qualité")).toBeChecked();
  await expect(chosen(page, "GIF animés", "toujours continuer")).toBeChecked();
  await expect(page.getByRole("switch")).not.toBeChecked();
  await page.goto("/compresser");
  await expect(chosen(page, "mode de compression", "qualité")).toBeChecked();

  await page.goto("/reglages/reinitialiser");
  await page.getByRole("button", { name: "rétablir les réglages par défaut" }).click();
  await expect.poll(() => background(page)).toBe("rgb(255, 255, 255)");
  await page.goto("/reglages/compression");
  await expect(chosen(page, "mode par défaut", "équilibré")).toBeChecked();
  await expect(page.getByRole("switch")).toBeChecked();
});

test("le dernier mode et le dernier écran sont retrouvés", async ({ page }) => {
  await page.goto("/compresser");
  await choose(page, "mode de compression", "performance");
  await page.reload();
  await expect(chosen(page, "mode de compression", "performance")).toBeChecked();
  await page.goto("/a-propos");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("à propos");
  // Le test va plus vite qu'une personne : il attend que l'écran soit mémorisé.
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("ashpaw:preferences")))
    .toContain("/a-propos");
  await page.goto("/");
  await expect(page).toHaveURL("/a-propos");
});

test("un stockage abîmé ou interdit ne casse rien", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem("ashpaw:settings", "{pas du json");
    localStorage.setItem("ashpaw:preferences", '{"theme":12,"lastScreen":"/ancien"}');
  });
  await page.goto("/");
  await expect(page).toHaveURL("/compresser");
  await expect(chosen(page, "mode de compression", "équilibré")).toBeChecked();

  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => {
        throw new DOMException("interdit", "SecurityError");
      },
    });
  });
  await page.goto("/compresser");
  await choose(page, "mode de compression", "qualité");
  await expect(chosen(page, "mode de compression", "qualité")).toBeChecked();
  expect(errors).toEqual([]);
});

test("sur téléphone, toutes les sections se suivent", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/reglages");
  await expect(page.getByRole("radiogroup")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /rétablir/ })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
