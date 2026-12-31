// Vérifie que chaque frontière d'architecture fait échouer le lint.
import { readFileSync } from "node:fs";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, test } from "vitest";

// Les fichiers testés n'existent pas sur le disque : les règles typées sont coupées.
const eslint = new ESLint({
  overrideConfig: [
    {
      files: ["**/*.{ts,tsx}"],
      ...tseslint.configs.disableTypeChecked,
      languageOptions: { parserOptions: { project: false, projectService: false } },
    },
  ],
});

async function rulesBroken(filePath: string, code: string): Promise<(string | null)[]> {
  const results = await eslint.lintText(code, { filePath });
  return results.flatMap((result) => result.messages.map((message) => message.ruleId));
}

const fixture = (name: string): string =>
  readFileSync(new URL(`./lint-fixtures/${name}`, import.meta.url), "utf8");

const IMPORTS = "no-restricted-imports";
const GLOBALS = "no-restricted-globals";
const PROPERTIES = "no-restricted-properties";
const SYNTAX = "no-restricted-syntax";

describe("fixtures interdites", () => {
  test.each([
    ["core-utils-node-fs.ts", "packages/core/src/utils/x.ts", IMPORTS],
    ["web-dumb-service.tsx", "apps/web/src/feature/compress/x.tsx", IMPORTS],
    ["api-route-fetch.ts", "apps/api/src/routes/x.ts", GLOBALS],
  ])("%s", async (name, filePath, rule) => {
    expect(await rulesBroken(filePath, fixture(name))).toEqual([rule]);
  });
});

describe("interdit", () => {
  test.each([
    ["packages/core/src/entity/x.ts", 'import "fs/promises";', IMPORTS],
    ["packages/core/src/entity/x.ts", 'import "sharp";', IMPORTS],
    ["packages/core/src/utils/x.ts", 'import "@jsquash/webp";', IMPORTS],
    ["packages/core/src/utils/x.ts", 'import "../engine/node/encode-image.js";', IMPORTS],
    ["packages/core/src/utils/x.ts", "export const x = Date.now();", PROPERTIES],
    ["packages/core/src/utils/x.ts", "export const x = new Date();", SYNTAX],
    ["packages/core/src/utils/x.ts", "export const x = Math.random();", PROPERTIES],
    ["packages/core/src/utils/x.ts", 'console.log("x");', GLOBALS],
    ["packages/core/src/utils/x.ts", 'void globalThis.fetch("x");', PROPERTIES],
    ["packages/core/src/utils/x.ts", "export default 1;", SYNTAX],
    ["packages/core/src/engine/browser/x.ts", 'import "node:fs";', IMPORTS],
    ["packages/core/src/engine/browser/x.ts", 'import "../node/encode-image.js";', IMPORTS],
    ["packages/core/src/engine/node/x.ts", 'import "@jsquash/webp";', IMPORTS],
    ["packages/core/src/engine/node/x.ts", 'import "../browser/decode.js";', IMPORTS],
    ["apps/api/src/routes/x.ts", 'import "node:fs/promises";', IMPORTS],
    ["apps/api/src/routes/x.ts", 'import "node:child_process";', IMPORTS],
    ["apps/api/src/routes/x.ts", 'import "undici";', IMPORTS],
    ["apps/api/src/service/x.ts", 'void fetch("x");', GLOBALS],
    ["apps/extension/src/content/x.ts", 'eval("1");', "no-eval"],
    ["apps/extension/src/content/x.ts", 'new Function("1");', "no-new-func"],
    ["apps/extension/src/content/x.ts", "export const x = (u: string) => import(u);", SYNTAX],
    ["apps/extension/src/content/x.ts", 'void import("https://x.test/a.js");', SYNTAX],
    ["apps/extension/src/content/x.ts", 'export const host = "youtube.com";', SYNTAX],
    ["apps/extension/src/content/x.ts", "export const u = (p: string) => `//a.fr/${p}`;", SYNTAX],
    ["apps/web/src/data/service/x.ts", 'void fetch("x");', GLOBALS],
    ["apps/web/src/app.tsx", 'new Worker("x");', GLOBALS],
    ["apps/web/src/feature/compare/x.tsx", 'import "../../data/api/engine";', IMPORTS],
    ["apps/web/src/shared/ui/x.tsx", 'import "../../data/entity/settings";', IMPORTS],
    ["apps/web/src/shared/ui/x.tsx", 'import "../../feature/compress/file-row";', IMPORTS],
    ["apps/web/src/utils/x.ts", 'import "react";', IMPORTS],
    ["apps/web/src/utils/x.ts", 'import "../data/service/queue.service";', IMPORTS],
    ["apps/web/src/data/service/x.ts", 'import "@ashpaw/core/browser";', IMPORTS],
    ["apps/web/src/data/api/engine.worker.ts", 'import "@ashpaw/core/node";', IMPORTS],
    ["apps/web/src/feature/about/x-page.tsx", 'import "react-markdown";', IMPORTS],
  ])("%s : %s", async (filePath, code, rule) => {
    expect(await rulesBroken(filePath, code)).toContain(rule);
  });
});

describe("autorisé", () => {
  test.each([
    ["packages/core/src/engine/node/x.ts", 'import "node:fs";\nimport "sharp";'],
    ["packages/core/src/engine/browser/x.ts", 'import "@jsquash/webp";'],
    ["apps/api/src/service/x.ts", 'import "node:fs/promises";'],
    ["apps/extension/src/offscreen/x.ts", 'void import("./compress");'],
    ["apps/web/src/data/api/server.ts", 'void fetch("x");'],
    ["apps/web/src/data/api/engine.worker.ts", 'import "@ashpaw/core/browser";'],
    ["apps/web/src/feature/compress/compress-page.tsx", 'import "../../data/service/queue";'],
    ["apps/web/src/feature/support/amount-form.tsx", 'import "../../data/service/queue";'],
  ])("%s : %s", async (filePath, code) => {
    expect(await rulesBroken(filePath, code)).toEqual([]);
  });
});
