import { expect, test } from "vitest";

test("les trois entrées se chargent", async () => {
  await expect(import("../src/index")).resolves.toBeDefined();
  await expect(import("../src/browser")).resolves.toBeDefined();
  await expect(import("../src/node")).resolves.toBeDefined();
});
