// Vérifie que chaque frontière d'architecture fait échouer le lint.
import { readFileSync } from "node:fs";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { beforeAll, describe, expect, test } from "vitest";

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

// Le premier passage charge toutes les règles, ce qui peut dépasser le délai d'un test.
beforeAll(async () => {
  await eslint.lintText("", { filePath: "packages/core/src/image/x.ts" });
}, 60_000);

const fixture = (name: string): string =>
  readFileSync(new URL(`./lint-fixtures/${name}`, import.meta.url), "utf8");

const IMPORTS = "no-restricted-imports";
const GLOBALS = "no-restricted-globals";
const PROPERTIES = "no-restricted-properties";
const SYNTAX = "no-restricted-syntax";
const TYPED_IMPORTS = "@typescript-eslint/no-restricted-imports";

describe("fixtures interdites", () => {
  test.each([
    ["core-pure-node-fs.ts", "packages/core/src/image/x.ts", IMPORTS],
    ["web-dumb-store.tsx", "apps/web/src/features/compress/x.tsx", IMPORTS],
  ])("%s", async (name, filePath, rule) => {
    expect(await rulesBroken(filePath, fixture(name))).toEqual([rule]);
  });
});

describe("interdit", () => {
  test.each([
    ["packages/core/src/media/x.ts", 'import "fs/promises";', IMPORTS],
    ["packages/core/src/media/x.ts", 'import "sharp";', IMPORTS],
    ["packages/core/src/image/x.ts", 'import "@jsquash/webp";', IMPORTS],
    ["packages/core/src/image/x.ts", 'import "../engine/node/encode-image.js";', IMPORTS],
    ["packages/core/src/image/x.ts", "export const x = Date.now();", PROPERTIES],
    ["packages/core/src/image/x.ts", "export const x = new Date();", SYNTAX],
    ["packages/core/src/image/x.ts", "export const x = Math.random();", PROPERTIES],
    ["packages/core/src/image/x.ts", 'console.log("x");', GLOBALS],
    ["packages/core/src/image/x.ts", 'void globalThis.fetch("x");', PROPERTIES],
    ["packages/core/src/image/x.ts", "export default 1;", SYNTAX],
    ["packages/core/src/engine/browser/x.ts", 'import "node:fs";', IMPORTS],
    ["packages/core/src/engine/browser/x.ts", 'import "../node/encode-image.js";', IMPORTS],
    ["packages/core/src/engine/node/x.ts", 'import "@jsquash/webp";', IMPORTS],
    ["packages/core/src/engine/node/x.ts", 'import "../browser/decode.js";', IMPORTS],
    ["apps/extension/src/content/x.ts", 'eval("1");', "no-eval"],
    ["apps/extension/src/content/x.ts", 'new Function("1");', "no-new-func"],
    ["apps/extension/src/content/x.ts", "export const x = (u: string) => import(u);", SYNTAX],
    ["apps/extension/src/content/x.ts", 'void import("https://x.test/a.js");', SYNTAX],
    ["apps/extension/src/content/x.ts", 'export const host = "youtube.com";', SYNTAX],
    ["apps/extension/src/content/x.ts", "export const u = (p: string) => `//a.fr/${p}`;", SYNTAX],
    ["apps/web/src/features/queue/x.store.ts", 'void fetch("x");', GLOBALS],
    ["apps/web/src/app/app.tsx", 'new Worker("x");', GLOBALS],
    ["apps/web/src/shared/platform/engine.ts", 'void fetch("x");', GLOBALS],
    ["apps/web/src/features/compare/x.tsx", 'import "../../shared/platform/engine";', IMPORTS],
    ["apps/web/src/shared/ui/x.tsx", 'import "../../features/settings/settings";', IMPORTS],
    ["apps/web/src/shared/ui/x.tsx", 'import "../../features/compress/file-row";', IMPORTS],
    ["apps/web/src/shared/lib/x.ts", 'import "react";', IMPORTS],
    ["apps/web/src/shared/lib/x.ts", 'import "../../features/queue/queue.store";', IMPORTS],
    ["apps/web/src/features/queue/x.store.ts", 'import "@ashpaw/core/browser";', IMPORTS],
    ["apps/web/src/shared/platform/engine.worker.ts", 'import "@ashpaw/core/node";', IMPORTS],
    ["apps/web/src/features/about/x-page.tsx", 'import "react-markdown";', IMPORTS],
  ])("%s : %s", async (filePath, code, rule) => {
    expect(await rulesBroken(filePath, code)).toContain(rule);
  });
});

describe("le suffixe dit ce que fait un fichier du site", () => {
  // Sans suffixe, un .ts de features/ ou de shared/lib/ est pur.
  describe.each(["apps/web/src/features/queue/x.ts", "apps/web/src/shared/lib/x.ts"])(
    "%s",
    (pure) => {
      test.each([
        ['import "react";', IMPORTS],
        ['import "./queue.store";', IMPORTS],
        ['import "./downloads.service";', IMPORTS],
        ['import "../../shared/platform/engine";', IMPORTS],
        ['void fetch("x");', GLOBALS],
        ['new Worker("x");', GLOBALS],
        ['console.log("x");', GLOBALS],
        ["export const x = document.title;", GLOBALS],
        ["export const x = self.name;", GLOBALS],
        ["export const x = Date.now();", PROPERTIES],
        ["export const x = new Date();", SYNTAX],
        ["export const x = Math.random();", PROPERTIES],
        ["export const x = crypto.randomUUID();", PROPERTIES],
        ["export default 1;", SYNTAX],
      ])("interdit : %s", async (code, rule) => {
        expect(await rulesBroken(pure, code)).toContain(rule);
      });
    },
  );

  // Un composant dumb ne connaît que ses props.
  test.each([
    ["apps/web/src/features/compress/x.tsx", 'import "../queue/queue.store";'],
    ["apps/web/src/features/compress/x.tsx", 'import "../queue/downloads.service";'],
    ["apps/web/src/features/compress/x.tsx", 'import "../../shared/platform/archive";'],
    ["apps/web/src/shared/ui/x.tsx", 'import "./x.store";'],
    ["apps/web/src/shared/ui/x.tsx", 'import "./x.service";'],
    ["apps/web/src/shared/ui/x.tsx", 'import "../platform/engine";'],
  ])("interdit : %s, %s", async (filePath, code) => {
    expect(await rulesBroken(filePath, code)).toContain(IMPORTS);
  });

  // shared/ ne dépend jamais de features/.
  test.each(["lib/x.ts", "platform/x.ts", "platform/engine.worker.ts", "ui/x.tsx"])(
    "interdit : features/ dans shared/%s",
    async (file) => {
      const code = 'import "../../features/queue/job";';
      expect(await rulesBroken(`apps/web/src/shared/${file}`, code)).toContain(IMPORTS);
    },
  );

  test("interdit : une valeur de features/ dans texts/", async () => {
    const code = 'import { x } from "../features/queue/view";\nexport const y = x;';
    expect(await rulesBroken("apps/web/src/texts/fr.ts", code)).toContain(TYPED_IMPORTS);
  });
});

describe("autorisé", () => {
  test.each([
    ["packages/core/src/engine/node/x.ts", 'import "node:fs";\nimport "sharp";'],
    ["packages/core/src/engine/browser/x.ts", 'import "@jsquash/webp";'],
    ["apps/extension/src/offscreen/x.ts", 'void import("./compress");'],
    ["apps/web/src/shared/platform/engine.ts", 'new Worker("x");'],
    ["apps/web/src/shared/platform/engine.worker.ts", 'import "@ashpaw/core/browser";'],
    ["apps/web/src/features/compress/compress-page.tsx", 'import "../queue/queue.store";'],
    ["apps/web/src/features/support/amount-form.tsx", 'import "../queue/queue.store";'],
    ["apps/web/src/features/compress/compress-page.tsx", 'import "../queue/downloads.service";'],
    ["apps/web/src/features/queue/x.store.ts", 'import "../../shared/platform/engine";'],
    [
      "apps/web/src/features/queue/x.service.ts",
      'import "./queue.store";\nimport "../../shared/platform/engine";\nexport const x = new Date();',
    ],
    ["apps/web/src/features/queue/x.ts", "export const x = (now: Date) => now.getTime();"],
    [
      "apps/web/src/texts/fr.ts",
      'import type { ViewStatus } from "../features/queue/view";\nexport type X = ViewStatus;',
    ],
  ])("%s : %s", async (filePath, code) => {
    expect(await rulesBroken(filePath, code)).toEqual([]);
  });
});
