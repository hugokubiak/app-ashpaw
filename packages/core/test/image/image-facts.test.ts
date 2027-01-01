import { expect, test } from "vitest";
import { prepareImageFacts } from "../../src/image/image-facts";
import { err, ok } from "../../src/result";

test("une image fixe a une seule image", () => {
  expect(prepareImageFacts({ width: 10, height: 20 }, 50)).toEqual(
    ok({ width: 10, height: 20, frames: 1 }),
  );
});

test("la limite est comprise, et compte toutes les images d'une animation", () => {
  expect(prepareImageFacts({ width: 10_000, height: 5000 }, 50).ok).toBe(true);
  expect(prepareImageFacts({ width: 9000, height: 6000 }, 50)).toEqual(
    err({ kind: "too-large", megapixels: 54, max: 50 }),
  );
  expect(prepareImageFacts({ width: 1000, height: 1000, frames: 51 }, 50)).toEqual(
    err({ kind: "too-large", megapixels: 51, max: 50 }),
  );
});

test.each([
  [{}],
  [{ width: 0, height: 10 }],
  [{ width: 10, height: -1 }],
  [{ width: 1.5, height: 10 }],
  [{ width: "10", height: 10 }],
  [{ width: NaN, height: 10 }],
  [{ width: 10, height: 10, frames: 0 }],
])("illisible : %j", (dto) => {
  expect(prepareImageFacts(dto, 50)).toEqual(err({ kind: "unreadable" }));
});
