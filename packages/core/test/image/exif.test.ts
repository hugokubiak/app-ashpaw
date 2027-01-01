import sharp from "sharp";
import { expect, test } from "vitest";
import { readFixture } from "../../../../test/corpus/corpus";
import { listMetadata } from "../../src/image/exif";

test("toutes les informations personnelles sont nommées", () => {
  expect(listMetadata(readFixture("metadata.jpg"), "jpeg")).toEqual([
    "location",
    "device",
    "date",
    "author",
  ]);
});

test("un profil de couleur compte, une image nue n'a rien", () => {
  expect(listMetadata(readFixture("photo-iphone-sky.jpg"), "jpeg")).toEqual(["color-profile"]);
  expect(listMetadata(readFixture("screenshot.png"), "png")).toEqual([]);
  expect(listMetadata(readFixture("already-small.webp"), "webp")).toEqual([]);
});

test.each(["webp", "png"] as const)("lues aussi dans un %s", async (format) => {
  const file = await sharp(readFixture("metadata.jpg")).keepExif().toFormat(format).toBuffer();
  expect(listMetadata(new Uint8Array(file), format)).toContain("location");
});
