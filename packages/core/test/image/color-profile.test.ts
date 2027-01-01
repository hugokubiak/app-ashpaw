import { inflateSync } from "node:zlib";
import * as fc from "fast-check";
import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { readFixture } from "../../../../test/corpus/corpus";
import {
  type ColorProfile,
  convertToSrgb,
  findIcc,
  parseColorProfile,
} from "../../src/image/color-profile";
import type { ImageKind } from "../../src/media/media";

/** Profil d'une image JPEG ou WebP, où il n'est pas compressé. */
function readProfile(bytes: Uint8Array<ArrayBuffer>, format: ImageKind): ColorProfile | null {
  const icc = findIcc(bytes, format);
  return icc === null ? null : parseColorProfile(icc.data);
}

describe("Display P3 d'un iPhone", () => {
  const photo = readFixture("photo-iphone-hills.jpg");

  test("donne la même image que sharp, à un niveau près", async () => {
    const profile = readProfile(photo, "jpeg");
    if (profile === null) throw new Error("profil introuvable");
    const area = { left: 2400, top: 1400, width: 600, height: 600 };
    const raw = await sharp(photo, { ignoreIcc: true })
      .extract(area)
      .ensureAlpha()
      .raw()
      .toBuffer();
    const crop = await sharp(photo).extract(area).ensureAlpha().raw().toBuffer();
    const pixels = new Uint8ClampedArray(raw);
    convertToSrgb(pixels, profile);
    let far = 0;
    pixels.forEach((value, index) => {
      if (Math.abs(value - (crop[index] ?? 0)) > 1) far += 1;
    });
    expect(far / pixels.length).toBeLessThan(0.001);
  });

  test("le blanc, le gris et le noir ne bougent pas", () => {
    const profile = readProfile(photo, "jpeg");
    if (profile === null) throw new Error("profil introuvable");
    const pixels = new Uint8ClampedArray([255, 255, 255, 9, 128, 128, 128, 255, 0, 0, 0, 0]);
    convertToSrgb(pixels, profile);
    [255, 255, 255, 9, 128, 128, 128, 255, 0, 0, 0, 0].forEach((value, index) => {
      expect(Math.abs((pixels[index] ?? 0) - value)).toBeLessThanOrEqual(1);
    });
  });
});

test("une image sans profil rend null", () => {
  expect(findIcc(readFixture("metadata.jpg"), "jpeg")).toBeNull();
  expect(findIcc(readFixture("already-small.webp"), "webp")).toBeNull();
  expect(findIcc(readFixture("screenshot.png"), "png")).toBeNull();
  expect(findIcc(readFixture("pattern.avif"), "avif")).toBeNull();
});

test("le profil compressé d'un PNG est lu", async () => {
  const photo = readFixture("photo-iphone-hills.jpg");
  const png = new Uint8Array(await sharp(photo).resize(64).keepIccProfile().png().toBuffer());
  const icc = findIcc(png, "png");
  expect(icc?.isDeflated).toBe(true);
  expect(parseColorProfile(inflateSync(icc?.data ?? new Uint8Array()))).toEqual(
    readProfile(photo, "jpeg"),
  );
});

test("le profil d'un WebP est lu", async () => {
  const webp = await sharp(readFixture("photo-iphone-hills.jpg"))
    .resize(64)
    .keepIccProfile()
    .webp()
    .toBuffer();
  expect(readProfile(new Uint8Array(webp), "webp")).toEqual(
    readProfile(readFixture("photo-iphone-hills.jpg"), "jpeg"),
  );
});

test("un profil abîmé ne fait jamais planter", () => {
  const start = readFixture("photo-iphone-hills.jpg").slice(0, 4096);
  void fc.assert(
    fc.property(fc.nat(start.length - 1), fc.nat(255), fc.nat(start.length), (at, value, end) => {
      const damaged = start.slice(0, end);
      if (at < end) damaged[at] = value;
      readProfile(damaged, "jpeg");
    }),
  );
});
