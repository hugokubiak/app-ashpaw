import { describe, expect, test } from "vitest";
import { resample, resizeTo } from "../../src/image/resample";
import type { Size } from "../../src/image/resize";

const fill = ({ width, height }: Size, color: (x: number, y: number) => number[]) =>
  Uint8ClampedArray.from({ length: width * height * 4 }, (_, index) => {
    const pixel = Math.floor(index / 4);
    return color(pixel % width, Math.floor(pixel / width))[index % 4] ?? 0;
  });

const at = (pixels: Uint8ClampedArray, { width }: Size, x: number, y: number): number[] => [
  ...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 4),
];

describe("resample", () => {
  test("une couleur unie reste la même, jusqu'aux bords", () => {
    const [from, to] = [
      { width: 101, height: 67 },
      { width: 40, height: 27 },
    ];
    const output = resample(
      fill(from, () => [12, 200, 77, 255]),
      from,
      to,
    );
    expect(output.length).toBe(40 * 27 * 4);
    for (let i = 0; i < output.length; i += 4) {
      expect([...output.subarray(i, i + 4)]).toEqual([12, 200, 77, 255]);
    }
  });

  test("l'image n'est ni décalée ni retournée", () => {
    const [from, to] = [
      { width: 200, height: 100 },
      { width: 50, height: 25 },
    ];
    const quarters = fill(from, (x, y) => [x < 100 ? 0 : 250, y < 50 ? 0 : 250, 0, 255]);
    const output = resample(quarters, from, to);
    expect(at(output, to, 5, 5)).toEqual([0, 0, 0, 255]);
    expect(at(output, to, 45, 5)).toEqual([250, 0, 0, 255]);
    expect(at(output, to, 5, 20)).toEqual([0, 250, 0, 255]);
    // La frontière tombe entre deux pixels : elle reste symétrique.
    const [left = 0] = at(output, to, 24, 5);
    const [right = 0] = at(output, to, 25, 5);
    expect(Math.abs(left + right - 250)).toBeLessThan(15);
  });

  test("une couleur cachée sous du transparent ne bave pas", () => {
    const [from, to] = [
      { width: 80, height: 80 },
      { width: 20, height: 20 },
    ];
    // Rouge opaque à gauche, vert invisible à droite.
    const output = resample(
      fill(from, (x) => (x < 42 ? [255, 0, 0, 255] : [0, 255, 0, 0])),
      from,
      to,
    );
    for (let x = 0; x < 20; x += 1) {
      const [red = 0, green = 0, , alpha = 0] = at(output, to, x, 10);
      if (alpha > 0) expect([red, green]).toEqual([255, 0]);
    }
  });

  test.each([
    [
      { width: 1, height: 1 },
      { width: 1, height: 1 },
    ],
    [
      { width: 5, height: 3 },
      { width: 1, height: 1 },
    ],
    [
      { width: 1000, height: 1 },
      { width: 10, height: 1 },
    ],
  ])("tailles extrêmes : %j vers %j", (from, to) => {
    const output = resample(
      fill(from, () => [9, 9, 9, 255]),
      from,
      to,
    );
    expect(at(output, to, 0, 0)).toEqual([9, 9, 9, 255]);
  });
});

test("resizeTo ne copie rien quand la taille est déjà la bonne", () => {
  const size = { width: 2, height: 2 };
  const pixels = fill(size, () => [1, 2, 3, 4]);
  expect(resizeTo(pixels, size, size)).toBe(pixels);
});
