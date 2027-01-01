import { expect, test } from "vitest";
import { clampSplit, moveBy, START, zoomTo } from "../../../../src/features/compare/framing";

test("le zoom reste entre 100 % et 400 %", () => {
  expect(zoomTo(START, 9).zoom).toBe(4);
  expect(zoomTo(START, 0.2)).toEqual(START);
});

test("on ne sort jamais de l'image", () => {
  expect(moveBy(START, { x: 0.3, y: -0.3 })).toEqual({ zoom: 1, x: 0, y: -0 });
  expect(moveBy({ zoom: 2, x: 0, y: 0 }, { x: 5, y: -5 })).toEqual({ zoom: 2, x: 0.5, y: -0.5 });
});

test("le point visé reste en place pendant le zoom", () => {
  const point = { x: 0.2, y: -0.1 };
  const zoomed = zoomTo(START, 3, point);
  // Point de l'image affiché à cet endroit, avant et après.
  expect((point.x - zoomed.x) / zoomed.zoom).toBeCloseTo(0.2);
  expect((point.y - zoomed.y) / zoomed.zoom).toBeCloseTo(-0.1);
});

test("revenir à 100 % recentre l'image", () => {
  const { x, y } = zoomTo({ zoom: 4, x: 1.5, y: -1.5 }, 1);
  expect([Math.abs(x), Math.abs(y)]).toEqual([0, 0]);
});

test("le curseur reste dans le cadre", () => {
  expect([clampSplit(-4), clampSplit(42), clampSplit(120)]).toEqual([0, 42, 100]);
});
