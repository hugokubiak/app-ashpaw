import * as fc from "fast-check";
import { expect, test } from "vitest";
import { archiveName, dedupeNames, outputName } from "../../src/index";

test.each([
  ["IMG_2041.jpg", "webp", "IMG_2041.webp"],
  ["archive.2026.png", "webp", "archive.2026.webp"],
  ["sans-extension", "webp", "sans-extension.webp"],
  [".photo", "webp", ".photo.webp"],
  ["été à la mer.HEIC", "webp", "été à la mer.webp"],
  ["clip-plage.mov", "mp4", "clip-plage.mp4"],
] as const)("%s en %s donne %s", (name, output, expected) => {
  expect(outputName(name, output)).toBe(expected);
});

test("l'archive porte la date du jour", () => {
  expect(archiveName(new Date(2027, 0, 5, 23, 59))).toBe("ashpaw-2027-01-05.zip");
});

test("les doublons reçoivent un suffixe, dans l'ordre", () => {
  expect(dedupeNames(["a.webp", "b.webp", "a.webp", "a.webp"])).toEqual([
    "a.webp",
    "b.webp",
    "a-2.webp",
    "a-3.webp",
  ]);
});

test("un suffixe ne prend jamais un nom déjà pris, majuscules comprises", () => {
  expect(dedupeNames(["a.webp", "a-2.webp", "a.webp"])).toEqual(["a.webp", "a-2.webp", "a-3.webp"]);
  expect(dedupeNames(["A.webp", "a.webp"])).toEqual(["A.webp", "a-2.webp"]);
});

test("les noms rendus sont toujours tous différents", () => {
  const name = fc.stringMatching(/^[aA]?(-2|-3)?(\.webp)?$/);
  void fc.assert(
    fc.property(fc.array(name, { maxLength: 12 }), (names) => {
      const unique = dedupeNames(names).map((value) => value.toLowerCase());
      expect(new Set(unique).size).toBe(names.length);
    }),
  );
});
