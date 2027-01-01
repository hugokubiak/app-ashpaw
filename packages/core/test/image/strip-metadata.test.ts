import * as fc from "fast-check";
import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { readFixture } from "../../../../test/corpus/corpus";
import { listMetadata } from "../../src/image/exif";
import { stripMetadata } from "../../src/image/strip-metadata";
import { IMAGE_KINDS, type ImageKind } from "../../src/media/media";

const bytesOf = (buffer: Buffer): Uint8Array<ArrayBuffer> => new Uint8Array(buffer);
const contains = (bytes: Uint8Array, text: string): boolean =>
  Buffer.from(bytes).includes(text, 0, "latin1");

function strip(bytes: Uint8Array<ArrayBuffer>, format: ImageKind): Uint8Array<ArrayBuffer> {
  const stripped = stripMetadata(bytes, format);
  if (stripped === null) throw new Error("nettoyage impossible");
  return stripped;
}

const pixels = (bytes: Uint8Array): Promise<Buffer> =>
  sharp(bytes, { animated: true }).autoOrient().raw().toBuffer();

const XMP = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><secret>Fixture</secret></x:xmpmeta>';
const withEverything = (format: "jpeg" | "png" | "webp" | "avif"): Promise<Buffer> =>
  sharp(readFixture("metadata.jpg")).keepExif().withXmp(XMP).toFormat(format).toBuffer();

describe.each(["jpeg", "png", "webp", "avif"] as const)("%s", (format) => {
  test("mêmes pixels, plus aucune information personnelle", async () => {
    const source = bytesOf(await withEverything(format));
    expect(contains(source, "Fixture")).toBe(true);
    const stripped = strip(source, format);
    expect(contains(stripped, "Fixture")).toBe(false);
    expect(contains(stripped, "xmpmeta")).toBe(false);
    expect(listMetadata(stripped, format)).toEqual([]);
    expect((await pixels(stripped)).equals(await pixels(source))).toBe(true);
  });
});

describe.each(["jpeg", "png", "webp"] as const)("orientation et couleurs d'un %s", (format) => {
  test("l'orientation est gardée", async () => {
    const source = await sharp(readFixture("metadata.jpg"))
      .keepMetadata()
      .toFormat(format)
      .toBuffer();
    expect((await sharp(source).metadata()).orientation).toBe(6);
    const stripped = strip(bytesOf(source), format);
    expect(await sharp(stripped).metadata()).toMatchObject({ format, orientation: 6 });
    expect((await pixels(stripped)).equals(await pixels(bytesOf(source)))).toBe(true);
  });

  test("le profil de couleur est gardé", async () => {
    const photo = sharp(readFixture("photo-iphone-hills.jpg")).resize(200).keepIccProfile();
    const source = bytesOf(await photo.toFormat(format).toBuffer());
    const stripped = strip(source, format);
    expect(listMetadata(stripped, format)).toEqual(["color-profile"]);
    expect((await pixels(stripped)).equals(await pixels(source))).toBe(true);
  });
});

test("ce qui suit la fin d'un JPEG disparaît", () => {
  const photo = readFixture("photo-iphone-fog.jpg");
  const joined = new Uint8Array([...photo, ...new TextEncoder().encode("video jointe, position")]);
  const stripped = strip(joined, "jpeg");
  expect(contains(stripped, "video jointe")).toBe(false);
  expect(stripped).toEqual(strip(photo, "jpeg"));
});

test("un JPEG progressif, à plusieurs passes, reste entier", async () => {
  const source = bytesOf(
    await sharp(readFixture("photo-samsung-portrait.jpg")).jpeg({ progressive: true }).toBuffer(),
  );
  expect((await pixels(strip(source, "jpeg"))).equals(await pixels(source))).toBe(true);
});

test("un GIF animé garde ses images et sa boucle, pas ses commentaires", async () => {
  const gif = readFixture("animated.gif");
  const comment = [0x21, 0xfe, 7, ...new TextEncoder().encode("Fixture"), 0];
  const start = 13 + 3 * 2 ** (((gif[10] ?? 0) & 7) + 1);
  const commented = new Uint8Array([...gif.subarray(0, start), ...comment, ...gif.subarray(start)]);
  const stripped = strip(commented, "gif");
  expect(contains(stripped, "Fixture")).toBe(false);
  expect(await sharp(stripped, { animated: true }).metadata()).toMatchObject({
    pages: 12,
    loop: (await sharp(gif, { animated: true }).metadata()).loop,
  });
  expect((await pixels(stripped)).equals(await pixels(gif))).toBe(true);
});

test.each([
  ["photo-iphone-sky.jpg", "jpeg"],
  ["screenshot.png", "png"],
  ["transparent.png", "png"],
  ["already-small.webp", "webp"],
  ["pattern.avif", "avif"],
  ["still.gif", "gif"],
] as const)("%s déjà propre reste lisible à l'identique", async (file, format) => {
  const source = readFixture(file);
  expect((await pixels(strip(source, format))).equals(await pixels(source))).toBe(true);
});

test("le TIFF n'est pas pris en charge, un fichier coupé non plus", () => {
  expect(stripMetadata(readFixture("pattern.tiff"), "tiff")).toBeNull();
  expect(stripMetadata(readFixture("truncated.jpg"), "jpeg")).toBeNull();
});

test("un fichier abîmé ne fait jamais planter, ni tourner sans fin", async () => {
  const files = await Promise.all(
    (["jpeg", "png", "webp", "avif"] as const).map((format) => withEverything(format)),
  );
  void fc.assert(
    fc.property(
      fc.constantFrom(...files, Buffer.from(readFixture("still.gif"))),
      fc.nat(2000),
      fc.nat(255),
      fc.nat(20_000),
      fc.constantFrom(...IMAGE_KINDS),
      (file, at, value, end, format) => {
        const damaged = new Uint8Array(file.subarray(0, end));
        if (at < damaged.length) damaged[at] = value;
        stripMetadata(damaged, format);
      },
    ),
    { numRuns: 500 },
  );
});
