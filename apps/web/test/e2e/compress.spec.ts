import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { unzipSync } from "fflate";

test.use({ baseURL: "http://localhost:5311" });

const FIXTURES = join(import.meta.dirname, "../../../packages/core/test/fixtures");
const fixture = (name: string): string => join(FIXTURES, name);

const row = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name });
const choose = (page: Page, ...names: string[]) =>
  page.getByLabel("choisir des fichiers").setInputFiles(names.map(fixture));

for (const [device, viewport] of [
  ["ordinateur", { width: 1440, height: 820 }],
  ["téléphone", { width: 390, height: 844 }],
] as const) {
  test.describe(device, () => {
    test.use({ viewport });

    test("déposer, compresser, télécharger", async ({ page }) => {
      await page.goto("/compresser");
      await choose(
        page,
        "photo-iphone-fog.jpg",
        "screenshot.png",
        "already-small.webp",
        "truncated.jpg",
        "huge.jpg",
        "vector.svg",
      );
      await expect(row(page, "photo-iphone-fog.jpg")).toContainText("terminé", { timeout: 20_000 });
      await expect(row(page, "photo-iphone-fog.jpg")).toContainText("JPG → WEBP");
      await expect(row(page, "photo-iphone-fog.jpg")).toContainText(/1,1\sMo → 139\sKo/);
      await expect(row(page, "already-small.webp")).toContainText("original conservé");
      await expect(row(page, "truncated.jpg")).toContainText("fichier abîmé ou incomplet");
      await expect(row(page, "huge.jpg")).toContainText("54 Mpx, maximum 50");
      await expect(row(page, "vector.svg")).toContainText("déjà vectoriel");
      await expect(page.getByText("6 fichiers · 2 terminés")).toBeVisible();
      await expect(page.getByText("économisés")).toBeVisible();

      const downloading = page.waitForEvent("download");
      await page.getByRole("button", { name: "télécharger photo-iphone-fog.webp" }).click();
      const download = await downloading;
      expect(download.suggestedFilename()).toBe("photo-iphone-fog.webp");
      const saved = readFileSync(await download.path());
      expect(saved.subarray(8, 12).toString()).toBe("WEBP");

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

test("tout télécharger range chaque résultat dans l'archive", async ({ page }) => {
  await page.goto("/compresser");
  const photo = readFileSync(fixture("metadata.jpg"));
  await page.getByLabel("choisir des fichiers").setInputFiles([
    { name: "été.jpg", mimeType: "image/jpeg", buffer: photo },
    { name: "été.jpeg", mimeType: "image/jpeg", buffer: photo },
  ]);
  await choose(page, "already-small.webp", "truncated.jpg");
  await expect(row(page, "truncated.jpg")).toContainText("abîmé");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "tout télécharger" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^ashpaw-\d{4}-\d{2}-\d{2}\.zip$/);
  const files = unzipSync(new Uint8Array(readFileSync(await download.path())));
  expect(Object.keys(files)).toEqual(["été.webp", "été-2.webp", "already-small.webp"]);
  for (const content of Object.values(files)) {
    expect(Buffer.from(content.subarray(8, 12)).toString()).toBe("WEBP");
  }
});

test("aucune image ne quitte l'appareil", async ({ page }) => {
  await page.goto("/compresser", { waitUntil: "networkidle" });
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${String(request.postData()?.length ?? 0)}`,
    );
  });
  await choose(page, "metadata.jpg");
  await expect(row(page, "metadata.jpg")).toContainText("terminé");
  // Le premier fichier charge le moteur, depuis le site lui-même. Rien n'est envoyé.
  for (const request of requests) {
    expect(request).toMatch(/^GET http:\/\/localhost:5311\/assets\/\S+ 0$/);
  }
  requests.length = 0;
  await choose(page, "photo-iphone-fog.jpg");
  await expect(row(page, "photo-iphone-fog.jpg")).toContainText("terminé");
  expect(requests).toEqual([]);
});

test("l'écran reste fluide pendant une compression", async ({ page }) => {
  await page.goto("/compresser");
  await choose(page, "metadata.jpg");
  await expect(row(page, "metadata.jpg")).toContainText("terminé");
  // Plus longue pause entre deux images de l'écran, pendant tout le travail.
  const watching = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let [last, longest, hasStarted] = [performance.now(), 0, false];
        const tick = (now: number) => {
          longest = Math.max(longest, now - last);
          last = now;
          const isRunning = document.querySelector('[role="progressbar"]') !== null;
          if (hasStarted && !isRunning) resolve(longest);
          else requestAnimationFrame(tick);
          hasStarted ||= isRunning;
        };
        requestAnimationFrame(tick);
      }),
  );
  await choose(page, "photo-iphone-hills.jpg");
  // Une compression de 12 Mpx dure plus d'une seconde : sur le fil principal, elle le bloquerait.
  expect(await watching).toBeLessThan(500);
});

test("glisser des fichiers sur la page", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit ne laisse pas fabriquer un dépôt de fichiers");
  await page.goto("/compresser");
  const content = readFileSync(fixture("screenshot.png")).toString("base64");
  await page.evaluate((base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([bytes], "glissé.png"));
    document.body.dispatchEvent(new DragEvent("drop", { dataTransfer, bubbles: true }));
  }, content);
  await expect(row(page, "glissé.png")).toContainText("terminé");
});

test("changer de mode propose de recompresser, sans le faire", async ({ page }) => {
  await page.goto("/compresser");
  await choose(page, "photo-iphone-fog.jpg");
  const file = row(page, "photo-iphone-fog.jpg");
  await expect(file).toContainText("terminé");
  await page.getByText("performance", { exact: true }).click();
  await expect(file).toContainText("139");
  await page.getByRole("button", { name: "recompresser en performance" }).click();
  await expect(file).toContainText(/→ 41\sKo|→ 43\sKo/);
  await expect(page.getByRole("button", { name: /recompresser/ })).toHaveCount(0);
});

test("un GIF animé demande avant de perdre son animation", async ({ page, browserName }) => {
  test.skip(
    browserName === "webkit" && process.platform === "win32",
    "le WebKit de Playwright n'a pas OffscreenCanvas sous Windows",
  );
  await page.goto("/compresser");
  await choose(page, "animated.gif", "still.gif");
  const dialog = page.getByRole("dialog", { name: "animation perdue dans le navigateur" });
  await expect(dialog).toContainText("animated.gif est animé");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(row(page, "still.gif")).toBeVisible();
  await expect(row(page, "animated.gif")).toHaveCount(0);

  await choose(page, "animated.gif");
  await dialog.getByRole("button", { name: "continuer" }).click();
  await expect(row(page, "animated.gif")).toContainText(/terminé|original conservé/);
});

test("tout se fait au clavier", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari ne passe pas sur les liens avec Tab par défaut");
  await page.goto("/compresser");
  await page.getByRole("radio", { name: "équilibré" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "performance" })).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("choisir des fichiers")).toBeFocused();
});
