import * as fc from "fast-check";
import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { convertToSrgb, readColorProfile } from "../../src/index";
import { readFixture } from "../corpus";

describe("Display P3 d'un iPhone", () => {
  const photo = readFixture("photo-iphone-hills.jpg");

  test("donne la même image que sharp, à un niveau près", async () => {
    const profile = readColorProfile(photo, "jpeg");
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
    const profile = readColorProfile(photo, "jpeg");
    if (profile === null) throw new Error("profil introuvable");
    const pixels = new Uint8ClampedArray([255, 255, 255, 9, 128, 128, 128, 255, 0, 0, 0, 0]);
    convertToSrgb(pixels, profile);
    [255, 255, 255, 9, 128, 128, 128, 255, 0, 0, 0, 0].forEach((value, index) => {
      expect(Math.abs((pixels[index] ?? 0) - value)).toBeLessThanOrEqual(1);
    });
  });
});

test("une image sans profil rend null", () => {
  expect(readColorProfile(readFixture("metadata.jpg"), "jpeg")).toBeNull();
  expect(readColorProfile(readFixture("already-small.webp"), "webp")).toBeNull();
  expect(readColorProfile(readFixture("screenshot.png"), "png")).toBeNull();
});

test("le profil d'un WebP est lu", async () => {
  const webp = await sharp(readFixture("photo-iphone-hills.jpg"))
    .resize(64)
    .keepIccProfile()
    .webp()
    .toBuffer();
  expect(readColorProfile(webp, "webp")).toEqual(
    readColorProfile(readFixture("photo-iphone-hills.jpg"), "jpeg"),
  );
});

test("un profil abîmé ne fait jamais planter", () => {
  const start = readFixture("photo-iphone-hills.jpg").slice(0, 4096);
  void fc.assert(
    fc.property(fc.nat(start.length - 1), fc.nat(255), fc.nat(start.length), (at, value, end) => {
      const damaged = start.slice(0, end);
      if (at < end) damaged[at] = value;
      readColorProfile(damaged, "jpeg");
    }),
  );
});
