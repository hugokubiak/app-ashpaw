import * as fc from "fast-check";
import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { applyOrientation } from "../../src/image/orientation";
import { readOrientation, type Orientation } from "../../src/image/exif";
import { readFixture } from "../../../../test/corpus/corpus";

const ORIENTATIONS: readonly Orientation[] = [1, 2, 3, 4, 5, 6, 7, 8];

/** Image de 7 x 5 dont tous les pixels sont différents. */
const [width, height] = [7, 5];
const source = Uint8ClampedArray.from({ length: width * height * 4 }, (_, index) =>
  index % 4 === 3 ? 255 : (index * 7) % 251,
);
const raw = { width, height, channels: 4 } as const;

describe.each(ORIENTATIONS)("orientation %i", (orientation) => {
  test.each(["webp", "png"] as const)("lue dans un %s", async (format) => {
    const file = await sharp(source, { raw })
      .withMetadata({ orientation })
      .toFormat(format, { lossless: true })
      .toBuffer();
    expect(readOrientation(file, format)).toBe(orientation);
  });

  test("appliquée comme sharp", async () => {
    const file = await sharp(source, { raw }).withMetadata({ orientation }).png().toBuffer();
    const { data, info } = await sharp(file)
      .autoOrient()
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const turned = applyOrientation({ width, height, data: source.slice() }, orientation);
    expect([turned.width, turned.height]).toEqual([info.width, info.height]);
    expect([...turned.data]).toEqual([...data]);
  });
});

test("sans EXIF, l'image est droite", () => {
  expect(readOrientation(readFixture("already-small.webp"), "webp")).toBe(1);
  expect(readOrientation(readFixture("screenshot.png"), "png")).toBe(1);
});

test("un bloc EXIF abîmé ne fait jamais planter", async () => {
  const file = await sharp(source, { raw }).withMetadata({ orientation: 6 }).webp().toBuffer();
  void fc.assert(
    fc.property(fc.nat(file.length - 1), fc.nat(255), fc.nat(file.length), (at, value, end) => {
      const damaged = Uint8Array.from(file.subarray(0, end));
      if (at < end) damaged[at] = value;
      expect(ORIENTATIONS).toContain(readOrientation(damaged, "webp"));
      expect(ORIENTATIONS).toContain(readOrientation(damaged, "png"));
    }),
  );
});
