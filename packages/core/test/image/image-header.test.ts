import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { IMAGE_KINDS } from "../../src/media/media";
import { findIcc } from "../../src/image/color-profile";
import { isTruncated, readDeclaredSize } from "../../src/image/image-header";
import { readFixture } from "../../../../test/corpus/corpus";

describe("readDeclaredSize", () => {
  test.each([
    ["photo-iphone-sky.jpg", "jpeg", 4032, 3024],
    ["photo-samsung-portrait.jpg", "jpeg", 2700, 1784],
    ["truncated.jpg", "jpeg", 1280, 960],
    ["bomb.png", "png", 60_000, 60_000],
    ["already-small.webp", "webp", 1600, 1200],
    ["animated.gif", "gif", 320, 240],
    ["pattern.bmp", "bmp", 640, 480],
    ["pattern.avif", "avif", 640, 480],
    ["photo-iphone-hills.heic", "heic", 2016, 1512],
  ] as const)("%s", (file, format, width, height) => {
    expect(readDeclaredSize(readFixture(file), format)).toEqual({ width, height });
  });

  test("rend null quand l'en-tête est introuvable", () => {
    for (const format of IMAGE_KINDS) {
      expect(readDeclaredSize(new Uint8Array([1, 2, 3]), format)).toBeNull();
    }
  });
});

describe("isTruncated", () => {
  test.each([
    ["truncated.jpg", "jpeg", true],
    ["metadata.jpg", "jpeg", false],
    ["photo-iphone-fog.jpg", "jpeg", false],
    ["screenshot.png", "png", false],
    ["already-small.webp", "webp", false],
  ] as const)("%s", (file, format, expected) => {
    expect(isTruncated(readFixture(file), format)).toBe(expected);
  });

  test("un PNG coupé", () => {
    const png = readFixture("screenshot.png");
    expect(isTruncated(png.subarray(0, png.length - 100), "png")).toBe(true);
  });
});

test("aucune entrée ne fait planter la lecture de l'en-tête", () => {
  const starts = ["metadata.jpg", "transparent.png", "still.gif", "pattern.avif"].map((file) =>
    readFixture(file).slice(0, 128),
  );
  void fc.assert(
    fc.property(
      fc.constantFrom(...starts),
      fc.nat(128),
      fc.uint8Array({ maxLength: 256 }),
      fc.constantFrom(...IMAGE_KINDS),
      (start, length, noise, format) => {
        const bytes = new Uint8Array([...start.subarray(0, length), ...noise]);
        readDeclaredSize(bytes, format);
        isTruncated(bytes, format);
        findIcc(bytes, format);
      },
    ),
  );
});
