import { readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { FIXTURES, FIXTURES_DIR } from "./corpus";

test("chaque fichier du corpus est décrit une fois, et chaque description a son fichier", () => {
  const onDisk = readdirSync(FIXTURES_DIR).filter((name) => name !== "index.json");
  expect(FIXTURES.map(({ file }) => file).sort()).toEqual(onDisk.sort());
});

test.each(FIXTURES.map((fixture) => [fixture.file, fixture] as const))(
  "%s a sa licence, et sa source si c'est une photo",
  (_file, fixture) => {
    expect(fixture.tests.length).toBeGreaterThan(0);
    if (fixture.origin === "photo") {
      expect(fixture.license).toBe("CC0-1.0");
      expect(fixture.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(fixture.author).toBeTruthy();
      expect(fixture.changes).toBeTruthy();
    } else {
      expect(fixture).toMatchObject({ origin: "generated", license: "MIT" });
    }
  },
);
