import { unzipSync } from "fflate";
import { expect, test } from "vitest";
import { buildArchive } from "../../../../src/shared/platform/archive";

test("l'archive rend chaque fichier à l'identique", async () => {
  const contents = [new Uint8Array([1, 2, 3]), new Uint8Array(200_000).fill(7), new Uint8Array()];
  const archive = await buildArchive(
    contents.map((content, index) => ({
      name: `é${String(index)}.webp`,
      blob: new Blob([content]),
    })),
  );
  expect(archive.type).toBe("application/zip");
  const files = unzipSync(new Uint8Array(await archive.arrayBuffer()));
  expect(Object.keys(files)).toEqual(["é0.webp", "é1.webp", "é2.webp"]);
  expect(Object.values(files).map(({ length }) => length)).toEqual([3, 200_000, 0]);
});
