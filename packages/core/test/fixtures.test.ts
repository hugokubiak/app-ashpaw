import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";

type Fixture = Readonly<
  Record<"file" | "kind" | "origin" | "license", string> & {
    tests: readonly string[];
    author?: string;
    source?: string;
    changes?: string;
  }
>;

const dir = new URL("./fixtures/", import.meta.url);
const { files } = JSON.parse(readFileSync(new URL("index.json", dir), "utf8")) as {
  files: readonly Fixture[];
};

test("chaque fichier du corpus est décrit une fois, et chaque description a son fichier", () => {
  const onDisk = readdirSync(dir).filter((name) => name !== "index.json");
  expect(files.map(({ file }) => file).sort()).toEqual(onDisk.sort());
});

test.each(files.map((fixture) => [fixture.file, fixture] as const))(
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
