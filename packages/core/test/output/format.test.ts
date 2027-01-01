import { expect, test } from "vitest";
import {
  formatBytes,
  formatDimensions,
  formatGain,
  formatMegapixels,
} from "../../src/output/format";

/** Les espaces insécables se lisent mal dans un test. */
const plain = (text: string): string => text.replaceAll(/[\u00a0\u202f]/g, " ");

test.each([
  [0, "0 o"],
  [999, "999 o"],
  [1000, "1 Ko"],
  [48_213, "48 Ko"],
  [999_499, "999 Ko"],
  [999_500, "1 Mo"],
  [1_300_000, "1,3 Mo"],
  [10_740_000, "10,7 Mo"],
  [99_940_000, "99,9 Mo"],
  [99_960_000, "100 Mo"],
  [182_300_000, "182 Mo"],
  [2_150_000_000, "2,2 Go"],
  [3_000_000_000_000, "3 000 Go"],
])("%i octets : %s", (bytes, expected) => {
  expect(plain(formatBytes(bytes, "fr"))).toBe(expected);
});

test("le nombre et son unité ne se séparent pas en fin de ligne", () => {
  expect(formatBytes(48_213, "fr")).toBe("48\u00a0Ko");
});

test("en anglais", () => {
  expect(plain(formatBytes(10_740_000, "en"))).toBe("10.7 MB");
  expect(plain(formatGain(100, 12, "en"))).toBe("\u221288%");
});

test.each([
  [10_740_000, 1_300_000, "\u221288 %"],
  [2_600_000, 1_222_000, "\u221253 %"],
  [100, 100, "0 %"],
  [1000, 998, "0 %"],
  [10_000, 1, "\u221299 %"],
  [100, 171, "+71 %"],
  [0, 0, "0 %"],
])("de %i à %i : %s", (before, after, expected) => {
  expect(plain(formatGain(before, after, "fr"))).toBe(expected);
});

test.each([
  [61, "61"],
  [50.01, "50,1"],
  [3600, "3 600"],
])("%d mégapixels : %s", (megapixels, expected) => {
  expect(plain(formatMegapixels(megapixels, "fr"))).toBe(expected);
});

test("dimensions", () => {
  expect(formatDimensions({ width: 2400, height: 1600 })).toBe("2400 × 1600");
});
