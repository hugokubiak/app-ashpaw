import { expect, test } from "vitest";

test("l'entrée se charge", async () => {
  await expect(import("../src/index")).resolves.toBeDefined();
});
