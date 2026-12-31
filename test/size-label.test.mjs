import { expect, test } from "vitest";
import { countLines, sizeLabel } from "../scripts/size-label.mjs";

const file = (path, additions, deletions = 0) => ({ path, additions, deletions });

test("countLines additionne les lignes ajoutées et retirées", () => {
  expect(countLines([file("a.ts", 3, 2), file("packages/core/src/b.ts", 10)])).toBe(15);
  expect(countLines([])).toBe(0);
});

test("countLines ignore le lockfile, le corpus et les fichiers binaires", () => {
  expect(
    countLines([
      file("package-lock.json", 900),
      file("packages/core/test/fixtures/index.json", 300),
      file("apps/web/src/banner.webp", 50),
      file("apps/web/src/app.tsx", 4),
    ]),
  ).toBe(4);
});

test.each([
  [0, "size: xs"],
  [9, "size: xs"],
  [10, "size: s"],
  [99, "size: s"],
  [100, "size: m"],
  [399, "size: m"],
  [400, "size: l"],
  [999, "size: l"],
  [1000, "size: xl"],
])("%i lignes donnent %s", (lines, label) => {
  expect(sizeLabel(lines)).toBe(label);
});
