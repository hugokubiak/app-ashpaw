// Vérifie bump.mjs et check-version.mjs sur un petit monorepo temporaire.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";

let root = "";

const write = (file: string, content: object): void => {
  writeFileSync(join(root, file), JSON.stringify(content));
};
const read = (file: string): unknown => JSON.parse(readFileSync(join(root, file), "utf8"));
const run = (script: string, arg: string): number | null =>
  spawnSync(
    process.execPath,
    [fileURLToPath(new URL(`../scripts/ci/${script}`, import.meta.url)), arg],
    { cwd: root },
  ).status;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "ashpaw-release-"));
  mkdirSync(join(root, "packages/a"), { recursive: true });
  mkdirSync(join(root, "packages/b"), { recursive: true });
  write("package.json", { name: "root", version: "0.0.0", workspaces: ["packages/*"] });
  write("packages/a/package.json", { name: "@t/a", version: "0.0.0" });
  write("packages/b/package.json", {
    name: "@t/b",
    version: "0.0.0",
    dependencies: { "@t/a": "0.0.0" },
  });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

test("bump met la même version partout, dépendances internes et lockfile compris", () => {
  expect(run("bump.mjs", "1.2.3-beta.1")).toBe(0);
  expect(read("package.json")).toMatchObject({ version: "1.2.3-beta.1" });
  expect(read("packages/a/package.json")).toMatchObject({ version: "1.2.3-beta.1" });
  expect(read("packages/b/package.json")).toMatchObject({
    version: "1.2.3-beta.1",
    dependencies: { "@t/a": "1.2.3-beta.1" },
  });
  expect(read("package-lock.json")).toMatchObject({
    version: "1.2.3-beta.1",
    packages: { "packages/a": { version: "1.2.3-beta.1" } },
  });
  expect(run("check-version.mjs", "v1.2.3-beta.1")).toBe(0);
}, 30_000);

test("bump refuse une version mal formée sans rien modifier", () => {
  expect(run("bump.mjs", "v1.2")).toBe(1);
  expect(read("package.json")).toMatchObject({ version: "0.0.0" });
});

test("check-version refuse un tag différent, ou un paquet resté en arrière", () => {
  expect(run("check-version.mjs", "v0.0.1")).toBe(1);
  write("packages/a/package.json", { name: "@t/a", version: "0.0.1" });
  expect(run("check-version.mjs", "v0.0.0")).toBe(1);
});
