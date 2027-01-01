import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import type { FileReject } from "../../../src/media/reject";
import type { ImageOptions } from "../../../src/image/image";
import type { Mode } from "../../../src/mode/mode";
import { compressImage as compressInNode } from "../../../src/node";
import { readFixture } from "../../../../../test/corpus/corpus";
import type { Report } from "./harness/main";

test.use({ baseURL: "http://localhost:5310" });

const report = (
  page: Page,
  file: string,
  mode: Mode = "balanced",
  options: ImageOptions = {},
): Promise<Report> =>
  page.evaluate(([f, m, o]) => globalThis.compress(f, m, o), [file, mode, options] as const);

async function compress(page: Page, file: string, mode?: Mode, options?: ImageOptions) {
  const result = await report(page, file, mode, options);
  if (!result.ok) throw new Error(`${file}: ${result.error.kind}`);
  return { ...result, bytes: Buffer.from(result.base64, "base64") };
}

const KEEP_RESULT: ImageOptions = { keepLighterOriginal: false };
/** Le WebKit de Playwright pour Windows est incomplet. Celui de la CI ne l'est pas. */
const noNativeDecoder = (): boolean =>
  test.info().project.name === "webkit" && process.platform === "win32";

test.beforeEach(async ({ page }) => {
  await page.goto("/packages/core/test/engine/browser/harness/index.html");
  await page.waitForFunction(() => typeof globalThis.compress === "function");
});

const COMMON = [
  "photo-iphone-sky.jpg",
  "photo-iphone-hills.jpg",
  "photo-iphone-fog.jpg",
  "photo-samsung-portrait.jpg",
  "already-small.webp",
  "screenshot.png",
  "transparent.png",
  "png-named-as.jpg",
  "metadata.jpg",
];

for (const mode of ["quality", "balanced", "performance"] as const) {
  test(`même poids que Node à 2 % près, mode ${mode}`, async ({ page }) => {
    test.setTimeout(120_000);
    for (const file of COMMON) {
      const node = await compressInNode(readFixture(file), mode);
      if (!node.ok) throw new Error(file);
      const { image } = await compress(page, file, mode);
      const gap = Math.abs(image.after.size / node.value.after.size - 1);
      expect.soft(image.kept, file).toBe(node.value.kept);
      expect.soft(gap, file).toBeLessThan(0.02);
      expect.soft(image.after, file).toMatchObject({
        width: node.value.after.width,
        height: node.value.after.height,
      });
    }
  });
}

test("orientation appliquée, métadonnées retirées", async ({ page }) => {
  const { bytes, image } = await compress(page, "metadata.jpg");
  expect(image.after).toMatchObject({ width: 600, height: 800 });
  const metadata = await sharp(bytes).metadata();
  expect(metadata).toMatchObject({ format: "webp", width: 600, height: 800 });
  expect(metadata.exif ?? metadata.icc ?? metadata.xmp).toBeUndefined();
  // La mire a une bande rouge à gauche, qui passe en haut après rotation.
  const pixel = await sharp(bytes)
    .extract({ left: 300, top: 60, width: 1, height: 1 })
    .raw()
    .toBuffer();
  expect(pixel[0]).toBeGreaterThan(200);
  expect(pixel[1]).toBeLessThan(60);
});

test("un profil Display P3 est converti comme dans Node", async ({ page }) => {
  const area = { left: 3600, top: 2200, width: 200, height: 200 };
  const mean = async (input: Uint8Array): Promise<number[]> => {
    const crop = await sharp(input).extract(area).png().toBuffer();
    return (await sharp(crop).stats()).channels.map((channel) => channel.mean);
  };
  const { bytes } = await compress(page, "photo-iphone-hills.jpg", "quality");
  const expected = await mean(readFixture("photo-iphone-hills.jpg"));
  (await mean(bytes)).forEach((value, index) => {
    expect(Math.abs(value - (expected[index] ?? 0))).toBeLessThan(2);
  });
});

test("transparence conservée", async ({ page }) => {
  const { bytes } = await compress(page, "transparent.png");
  const alpha = await sharp(bytes)
    .extract({ left: 5, top: 5, width: 1, height: 1 })
    .ensureAlpha()
    .raw()
    .toBuffer();
  expect(alpha[3]).toBe(0);
});

test("un GIF animé perd son animation, et le résultat le dit", async ({ page }) => {
  test.skip(noNativeDecoder(), "WebKit n'a pas OffscreenCanvas sous Windows");
  const { image } = await compress(page, "animated.gif", "balanced", {
    keepLighterOriginal: false,
  });
  expect(image.before.frames).toBe(12);
  expect(image.after.frames).toBe(1);
});

test("fichiers refusés sans plantage", async ({ page }) => {
  const refused: [string, FileReject][] = [
    ["huge.jpg", { kind: "too-large", megapixels: 54, max: 50 }],
    ["bomb.png", { kind: "too-large", megapixels: 3600, max: 50 }],
    ["truncated.jpg", { kind: "unreadable" }],
    ["empty.jpg", { kind: "unreadable" }],
    ["vector.svg", { kind: "refused-format", format: "svg" }],
  ];
  for (const [file, error] of refused) {
    expect(await report(page, file), file).toEqual({ ok: false, error });
  }
  // Le Worker marche toujours après ces refus.
  expect((await report(page, "transparent.png")).ok).toBe(true);
});

test("un JPEG corrompu ne bloque pas les suivants", async ({ page }) => {
  const photo = readFixture("metadata.jpg");
  // En-tête valide, tables de Huffman effacées.
  const damaged = photo.map((byte, index) => (index > 700 && index < 1400 ? 0xc4 : byte));
  await page.route("**/damaged.jpg", (route) => route.fulfill({ body: Buffer.from(damaged) }));
  const result = await report(page, "damaged.jpg");
  if (!result.ok) expect(result.error).toEqual({ kind: "unreadable" });
  expect((await compress(page, "metadata.jpg")).image.after).toMatchObject({ height: 800 });
});

test("PNG avec profil P3, WebP avec orientation EXIF", async ({ page }) => {
  const photo = sharp(readFixture("photo-iphone-hills.jpg")).resize(800);
  const files = {
    "p3.png": await photo.clone().keepIccProfile().png().toBuffer(),
    "turned.webp": await sharp(readFixture("metadata.jpg")).keepExif().webp().toBuffer(),
  };
  for (const [name, body] of Object.entries(files)) {
    await page.route(`**/${name}`, (route) => route.fulfill({ body }));
    const node = await compressInNode(new Uint8Array(body), "balanced", KEEP_RESULT);
    if (!node.ok) throw new Error(name);
    const { image } = await compress(page, name, "balanced", KEEP_RESULT);
    expect(image.after, name).toMatchObject({
      width: node.value.after.width,
      height: node.value.after.height,
    });
    expect(Math.abs(image.after.size / node.value.after.size - 1), name).toBeLessThan(0.02);
  }
});

test("un format que ce navigateur ne lit pas rend un code clair", async ({ page }, { project }) => {
  test.skip(noNativeDecoder(), "WebKit n'a pas OffscreenCanvas sous Windows");
  for (const [file, format] of [
    ["pattern.avif", "avif"],
    ["pattern.tiff", "tiff"],
    ["photo-iphone-hills.heic", "heic"],
  ] as const) {
    const result = await report(page, file, "balanced", { keepLighterOriginal: false });
    console.log(project.name, file, result.ok ? "lu" : result.error.kind);
    if (!result.ok) expect(result.error).toEqual({ kind: "no-decoder", format });
  }
  expect((await report(page, "pattern.bmp")).ok).toBe(true);
});

test("sans WebAssembly, les codecs du navigateur prennent le relais", async ({ page, context }) => {
  let blocked = 0;
  await context.route("**/*.wasm*", (route) => {
    blocked += 1;
    return route.abort();
  });
  test.skip(noNativeDecoder(), "WebKit n'a pas OffscreenCanvas sous Windows");
  const result = await report(page, "metadata.jpg");
  test.skip(blocked === 0, "ce navigateur ne laisse pas bloquer les requêtes d'un Worker");
  if (result.ok) {
    expect((await sharp(Buffer.from(result.base64, "base64")).metadata()).format).toBe("webp");
  } else {
    expect(result.error).toEqual({ kind: "no-encoder", output: "webp" });
  }
});

test("une photo de 12 Mpx prend moins de 3 secondes", async ({ page }, { project }) => {
  // Le premier fichier charge aussi l'encodeur.
  await compress(page, "transparent.png");
  const { milliseconds } = await compress(page, "photo-iphone-hills.jpg");
  console.log(project.name, "12 Mpx", Math.round(milliseconds), "ms");
  // La CI partage ses processeurs : la mesure n'y a pas de sens.
  if (process.env["CI"] === undefined) expect(milliseconds).toBeLessThan(3000);
});
