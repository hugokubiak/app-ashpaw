import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { fitWithin } from "../../src/image/resize";

describe("fitWithin", () => {
  test.each([
    [4032, 3024, 1920, 1920, 1440],
    [3024, 4032, 1920, 1440, 1920],
    [800, 600, 1920, 800, 600],
    [1920, 1080, 1920, 1920, 1080],
    [10_000, 1, 1920, 1920, 1],
  ])("%i x %i dans %i donne %i x %i", (width, height, max, expectedWidth, expectedHeight) => {
    expect(fitWithin({ width, height }, max)).toEqual({
      width: expectedWidth,
      height: expectedHeight,
    });
  });

  test("jamais agrandi, jamais au-delà de la limite, ratio conservé à un pixel près", () => {
    const side = fc.integer({ min: 1, max: 20_000 });
    void fc.assert(
      fc.property(side, side, side, (width, height, max) => {
        const fitted = fitWithin({ width, height }, max);
        expect(fitted.width).toBeLessThanOrEqual(width);
        expect(fitted.height).toBeLessThanOrEqual(height);
        expect(Math.max(fitted.width, fitted.height)).toBeLessThanOrEqual(max);
        const scale = Math.min(1, max / Math.max(width, height));
        expect(Math.abs(fitted.width - width * scale)).toBeLessThan(1);
        expect(Math.abs(fitted.height - height * scale)).toBeLessThan(1);
      }),
    );
  });
});
