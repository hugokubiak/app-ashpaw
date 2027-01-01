import { expect, test, type Page } from "@playwright/test";
import { join } from "node:path";

test.use({ baseURL: "http://localhost:5311" });

const FIXTURES = join(import.meta.dirname, "../../../packages/core/test/fixtures");

async function openFirst(page: Page): Promise<void> {
  await page.goto("/compresser");
  await page
    .getByLabel("choisir des fichiers")
    .setInputFiles(
      ["metadata.jpg", "screenshot.png", "truncated.jpg"].map((name) => join(FIXTURES, name)),
    );
  await expect(page.getByText("2 terminés sur 3")).toBeVisible();
  await page.getByRole("link", { name: "metadata.jpg" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("metadata.jpg");
}

const slider = (page: Page) => page.getByRole("slider");
const scale = (page: Page) =>
  page
    .getByRole("img", { name: /^original/ })
    .evaluate((image) => new DOMMatrix(getComputedStyle(image).transform).a);
const offset = (page: Page) =>
  page.getByRole("img", { name: /^original/ }).evaluate((image) => {
    const { e, f } = new DOMMatrix(getComputedStyle(image).transform);
    return [Math.round(e), Math.round(f)];
  });

for (const [device, viewport] of [
  ["ordinateur", { width: 1440, height: 820 }],
  ["téléphone", { width: 390, height: 844 }],
] as const) {
  test.describe(device, () => {
    test.use({ viewport });

    test("détails, voisins et autres modes", async ({ page }) => {
      await openFirst(page);
      await expect(page.getByText("1 sur 2")).toBeVisible();
      await expect(page.getByText("600 × 800 → 600 × 800")).toBeVisible();
      for (const text of ["position GPS", "modèle de l'appareil", "date de prise de vue"]) {
        await expect(page.getByText(text)).toBeVisible();
      }
      await expect(page.getByText("mode actuel")).toBeVisible();
      const before = await page.getByRole("img", { name: /^équilibré/ }).getAttribute("src");
      await page.getByRole("button", { name: "essayer performance" }).click();
      const result = page.getByRole("img", { name: /^performance/ });
      await expect(result).toBeVisible();
      expect(await result.getAttribute("src")).not.toBe(before);

      await page.getByRole("button", { name: "fichier suivant" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("screenshot.png");
      await expect(page.getByRole("img", { name: /^équilibré/ })).toBeVisible();
      await expect(page.getByRole("button", { name: "fichier suivant" })).toBeDisabled();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      await page.getByRole("link", { name: "retour à la liste" }).click();
      await expect(page.getByRole("button", { name: /recompresser/ })).toHaveCount(0);
      await expect(page.getByRole("listitem")).toHaveCount(3);
    });
  });
}

test("au clavier", async ({ page }) => {
  await openFirst(page);
  await slider(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider(page)).toHaveValue("51");
  await page.getByText("200 %", { exact: true }).click();
  expect(await scale(page)).toBe(2);
  await slider(page).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect(slider(page)).toHaveValue("51");
  expect((await offset(page))[0]).toBeLessThan(0);
});

test("à la souris", async ({ page }) => {
  await openFirst(page);
  const box = await page.getByRole("img", { name: /^équilibré/ }).boundingBox();
  if (box === null) throw new Error("image absente");
  const at = (x: number, y: number) => [box.x + box.width * x, box.y + box.height * y] as const;
  await page.mouse.move(...at(0.5, 0.5));
  await page.mouse.down();
  await page.mouse.move(...at(0.25, 0.5), { steps: 4 });
  await page.mouse.up();
  await expect(slider(page)).toHaveValue("25");

  await page.mouse.move(...at(0.75, 0.5));
  await page.mouse.wheel(0, -400);
  await expect.poll(() => scale(page)).toBeGreaterThan(1.5);
  const [x = 0] = await offset(page);
  // Zoomée, l'image se déplace, et le curseur reste où il est.
  await page.mouse.down();
  await page.mouse.move(...at(0.85, 0.5), { steps: 4 });
  await page.mouse.up();
  expect((await offset(page))[0]).toBeGreaterThan(x);
  await expect(slider(page)).toHaveValue("25");
});

test("une adresse inconnue ramène à la liste", async ({ page }) => {
  await page.goto("/compresser/42");
  await expect(page).toHaveURL("/compresser");
});

test("au doigt : deux doigts zooment", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "seul Chromium laisse simuler deux doigts");
  await openFirst(page);
  const box = await page.getByRole("img", { name: /^équilibré/ }).boundingBox();
  if (box === null) throw new Error("image absente");
  const client = await page.context().newCDPSession(page);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", spread: number) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd"
          ? []
          : [
              { x: x - spread, y, id: 1 },
              { x: x + spread, y, id: 2 },
            ],
    });
  await touch("touchStart", 50);
  await touch("touchMove", 75);
  await touch("touchMove", 110);
  await touch("touchEnd", 0);
  await expect.poll(() => scale(page)).toBeGreaterThan(1.8);
});
