import { expect, test } from "vitest";
import { IMAGE_KINDS, REFUSED_KINDS, VIDEO_KINDS } from "../../src/media/media";
import { IMAGE_PRESETS } from "../../src/mode/presets";
import { MAX_WEBP_SIDE } from "../../src/image/limits";
import { MODES } from "../../src/mode/mode";
import { err, ok } from "../../src/result";
import { planImage, planOutput, planRoute } from "../../src/image/plan";

test.each(IMAGE_KINDS)("%s va au moteur d'images", (format) => {
  expect(planRoute(format)).toEqual(ok({ media: "image", format }));
});

test.each(VIDEO_KINDS)("%s va au moteur vidéo", (format) => {
  expect(planRoute(format)).toEqual(ok({ media: "video", format }));
});

test.each(REFUSED_KINDS)("%s est refusé", (format) => {
  expect(planRoute(format)).toEqual(err({ kind: "refused-format", format }));
});

const photo = { width: 4032, height: 3024, frames: 1 };

test("planImage suit le preset du mode", () => {
  for (const mode of MODES) {
    const { quality, effort } = IMAGE_PRESETS[mode];
    expect(planImage(photo, mode, { canAnimate: true })).toMatchObject({
      output: "webp",
      quality,
      effort,
      keepAnimation: false,
    });
  }
  expect(planImage(photo, "balanced", { canAnimate: true })).toMatchObject({
    width: 4032,
    height: 3024,
  });
  expect(planImage(photo, "performance", { canAnimate: true })).toMatchObject({
    width: 1920,
    height: 1440,
  });
});

test("planImage applique les surcharges", () => {
  const plan = planImage(photo, "quality", {
    canAnimate: true,
    overrides: { quality: 50, maxDimension: 1008 },
  });
  expect(plan).toMatchObject({ quality: 50, width: 1008, height: 756 });
});

test("planImage ramène une image immense à ce que le WebP sait contenir", () => {
  const panorama = { width: 20_000, height: 1000, frames: 1 };
  expect(planImage(panorama, "quality", { canAnimate: true }).width).toBe(MAX_WEBP_SIDE);
});

test("planImage ne garde une animation que si l'encodeur sait le faire", () => {
  const animation = { width: 320, height: 240, frames: 12 };
  expect(planImage(animation, "balanced", { canAnimate: true }).keepAnimation).toBe(true);
  expect(planImage(animation, "balanced", { canAnimate: false }).keepAnimation).toBe(false);
});

test("planOutput rend l'original dès que le résultat n'est pas plus léger", () => {
  expect(planOutput(100, 99, true)).toBe("result");
  expect(planOutput(100, 100, true)).toBe("original");
  expect(planOutput(100, 101, true)).toBe("original");
  expect(planOutput(100, 101, false)).toBe("result");
});
