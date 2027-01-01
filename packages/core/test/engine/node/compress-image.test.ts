import sharp, { type SharpOptions } from "sharp";
import { describe, expect, test } from "vitest";
import { DEFAULT_MODE, type Mode } from "../../../src/mode/mode";
import { MAX_NODE_MEGAPIXELS } from "../../../src/image/limits";
import { NODE_IMAGE_KINDS } from "../../../src/media/media";
import { err } from "../../../src/result";
import type { CompressedImage, ImageOptions } from "../../../src/image/image";
import { compressImage } from "../../../src/node";
import { FIXTURES, readFixture } from "../../../../../test/corpus/corpus";

/** Compresse un fichier du corpus, et échoue s'il est refusé. */
async function compress(
  file: string,
  mode: Mode = DEFAULT_MODE,
  options: ImageOptions = {},
): Promise<CompressedImage> {
  const result = await compressImage(readFixture(file), mode, options);
  if (!result.ok) throw new Error(`${file}: ${result.error.kind}`);
  return result.value;
}

async function pixel(bytes: Uint8Array, left: number, top: number): Promise<number[]> {
  const area = { left, top, width: 1, height: 1 };
  return [...(await sharp(bytes).extract(area).ensureAlpha().raw().toBuffer())];
}

/** Couleur moyenne d'un carré de feuillage, très saturé. */
async function meanColor(bytes: Uint8Array, options: SharpOptions = {}): Promise<number[]> {
  const area = { left: 3600, top: 2200, width: 200, height: 200 };
  const crop = await sharp(bytes, options).extract(area).png().toBuffer();
  return (await sharp(crop).stats()).channels.map(({ mean }) => mean);
}

describe("tout le corpus en mode équilibré", () => {
  const broken = ["truncated.jpg", "bomb.png"];
  const readable = FIXTURES.filter(
    ({ file, kind }) => NODE_IMAGE_KINDS.some((known) => known === kind) && !broken.includes(file),
  );

  test.each(readable.map(({ file }) => file))("%s", async (file) => {
    const { bytes, kept, before, after } = await compress(file);
    expect(after.size).toBe(bytes.length);
    expect(after.size).toBeLessThanOrEqual(before.size);
    expect([after.width, after.height]).toEqual([before.width, before.height]);
    if (kept === "result") expect((await sharp(bytes).metadata()).format).toBe("webp");
  });
});

describe("jamais plus lourd", () => {
  test("une image déjà très compressée est rendue telle quelle", async () => {
    const original = readFixture("already-small.webp");
    const { kept, bytes, before, after } = await compress("already-small.webp");
    expect(kept).toBe("original");
    expect(bytes).toEqual(original);
    expect(after).toEqual(before);
  });

  test("un original rendu est nettoyé, mais garde son orientation", async () => {
    const exif = readFixture("metadata.jpg");
    const small = await sharp(exif).keepMetadata().webp({ quality: 1 }).toBuffer();
    const result = await compressImage(new Uint8Array(small), "quality");
    if (!result.ok) throw new Error(result.error.kind);
    const { kept, bytes, before, after, removedMetadata } = result.value;
    expect(kept).toBe("original");
    expect(removedMetadata).toEqual(["location", "device", "date", "author"]);
    expect(after.size).toBeLessThan(before.size);
    expect((await sharp(bytes).metadata()).orientation).toBe(6);
    expect(new TextDecoder("latin1").decode(bytes)).not.toContain("Fixture");
  });

  test("ce choix se désactive", async () => {
    const { kept, before, after } = await compress("already-small.webp", "balanced", {
      keepLighterOriginal: false,
    });
    expect(kept).toBe("result");
    expect(after.size).toBeGreaterThan(before.size);
  });
});

describe("jamais agrandi, ratio conservé", () => {
  test("une grande photo est réduite en mode performance", async () => {
    const { bytes, after } = await compress("photo-iphone-sky.jpg", "performance");
    expect(await sharp(bytes).metadata()).toMatchObject({ width: 1920, height: 1440 });
    expect(after).toMatchObject({ width: 1920, height: 1440 });
  });

  test("une petite image garde sa taille en mode performance", async () => {
    const { bytes } = await compress("screenshot.png", "performance");
    expect(await sharp(bytes).metadata()).toMatchObject({ width: 1280, height: 800 });
  });
});

describe("orientation", () => {
  test("une photo en portrait reste en portrait", async () => {
    const { bytes, before } = await compress("photo-samsung-portrait.jpg");
    expect(before).toMatchObject({ width: 1784, height: 2700 });
    const metadata = await sharp(bytes).metadata();
    expect(metadata).toMatchObject({ width: 1784, height: 2700 });
    expect(metadata.orientation).toBeUndefined();
  });

  test("les pixels sont tournés dans le bon sens", async () => {
    // La mire a une bande rouge à gauche, qui passe en haut après rotation.
    const { bytes } = await compress("metadata.jpg");
    const [red = 0, green = 0] = await pixel(bytes, 300, 60);
    expect(red).toBeGreaterThan(200);
    expect(green).toBeLessThan(60);
  });
});

describe("métadonnées et couleurs", () => {
  test("aucune métadonnée ne reste", async () => {
    expect((await sharp(readFixture("metadata.jpg")).metadata()).exif).toBeDefined();
    const { bytes, removedMetadata } = await compress("metadata.jpg");
    expect(removedMetadata).toEqual(["location", "device", "date", "author"]);
    const metadata = await sharp(bytes).metadata();
    for (const field of ["exif", "icc", "xmp", "iptc"] as const) {
      expect(metadata[field]).toBeUndefined();
    }
    expect(new TextDecoder("latin1").decode(bytes)).not.toContain("Fixture");
  });

  test("un profil Display P3 est converti en sRGB, pas seulement retiré", async () => {
    const source = readFixture("photo-iphone-hills.jpg");
    const { bytes } = await compress("photo-iphone-hills.jpg", "quality");
    const distance = (a: readonly number[], b: readonly number[]): number =>
      Math.max(...a.map((value, index) => Math.abs(value - (b[index] ?? 0))));

    const result = await meanColor(bytes);
    const converted = await meanColor(source);
    const profileIgnored = await meanColor(source, { ignoreIcc: true });
    expect(distance(result, converted)).toBeLessThan(1);
    expect(distance(result, profileIgnored)).toBeGreaterThan(3);
  });
});

describe("transparence et animation", () => {
  test("la transparence partielle est conservée", async () => {
    const source = readFixture("transparent.png");
    const { bytes } = await compress("transparent.png");
    for (const [x, y] of [
      [5, 5],
      [250, 300],
      [600, 300],
    ] as const) {
      const [before, after] = [await pixel(source, x, y), await pixel(bytes, x, y)];
      expect(Math.abs((before[3] ?? 0) - (after[3] ?? 0))).toBeLessThanOrEqual(2);
    }
  });

  test("un GIF animé reste animé", async () => {
    const { bytes, before, after } = await compress("animated.gif");
    expect(before).toMatchObject({ width: 320, height: 240, frames: 12 });
    expect(after).toMatchObject({ width: 320, height: 240, frames: 12 });
    expect(await sharp(bytes, { animated: true }).metadata()).toMatchObject({
      format: "webp",
      pages: 12,
      pageHeight: 240,
    });
  });
});

describe("fichiers refusés", () => {
  test.each([
    ["truncated.jpg", { kind: "unreadable" }],
    ["empty.jpg", { kind: "unreadable" }],
    ["bomb.png", { kind: "too-large", megapixels: 3600, max: MAX_NODE_MEGAPIXELS }],
    ["vector.svg", { kind: "refused-format", format: "svg" }],
    ["pattern.bmp", { kind: "no-decoder", format: "bmp" }],
    ["photo-iphone-hills.heic", { kind: "no-decoder", format: "heic" }],
    ["landscape.mp4", { kind: "no-decoder", format: "mp4" }],
  ])("%s", async (file, error) => {
    expect(await compressImage(readFixture(file), "balanced")).toEqual(err(error));
  });
});
