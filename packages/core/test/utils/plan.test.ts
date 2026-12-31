import { expect, test } from "vitest";
import { IMAGE_KINDS, REFUSED_KINDS, VIDEO_KINDS, err, ok, planRoute } from "../../src/index";

test.each(IMAGE_KINDS)("%s va au moteur d'images", (format) => {
  expect(planRoute(format)).toEqual(ok({ media: "image", format }));
});

test.each(VIDEO_KINDS)("%s va au moteur vidéo", (format) => {
  expect(planRoute(format)).toEqual(ok({ media: "video", format }));
});

test.each(REFUSED_KINDS)("%s est refusé", (format) => {
  expect(planRoute(format)).toEqual(err({ kind: "refused-format", format }));
});
