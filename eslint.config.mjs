// Règles de lint du monorepo.
//
// Sections : 1. Imports · 2. Briques des frontières · 3. Configuration
//
// Une règle ESLint définie deux fois pour un même fichier garde la dernière définition, sans
// fusion. Chaque bloc de frontière liste donc tout ce qui est interdit à ses fichiers.

// ─── 1. Imports ───
import { builtinModules } from "node:module";
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// ─── 2. Briques des frontières ───
const banImport = (regex, message) => ({ regex, message });
const imports = (...patterns) => ({ "no-restricted-imports": ["error", { patterns }] });

const NODE = banImport(
  `^node:|^(${builtinModules.filter((name) => !name.startsWith("_")).join("|")})(/|$)`,
  "Aucun module Node ici.",
);
const SHARP = banImport("^sharp(/|$)", "sharp est réservé à engine/node.");
const JSQUASH = banImport("^@jsquash/", "jsquash est réservé à engine/browser.");
const ENGINE = banImport("(^|/)engine(/|$)", "entity/ et utils/ ne dépendent pas de engine/.");
const ENGINE_NODE = banImport("^\\.\\.?/(.*/)?node(/|$|\\.)", "engine/browser ignore engine/node.");
const ENGINE_BROWSER = banImport(
  "^\\.\\.?/(.*/)?browser(/|$|\\.)",
  "engine/node ignore engine/browser.",
);
const UNDICI = banImport("^undici(/|$)", "Le serveur n'appelle rien à l'extérieur.");
const DISK_AND_PROCESS = banImport(
  "^(node:)?(fs|child_process)(/|$)",
  "Une route n'accède ni au disque ni aux processus : passer par un service.",
);
const WEB_SERVICE = banImport(
  "(^|/)data/service(/|$)",
  "Seuls *-page.tsx et *-form.tsx lisent les services.",
);
const WEB_API = banImport("(^|/)data/api(/|$)", "Seuls les services appellent data/api.");
const WEB_DATA = banImport("(^|/)data(/|$)", "shared/ui ne dépend pas de data/.");
const WEB_FEATURE = banImport("(^|/)feature(/|$)", "shared/ui ne dépend pas de feature/.");
const REACT = banImport("^react(-dom)?(/|$)", "utils/ est sans React.");
const CORE_NODE = banImport("^@ashpaw/core/node$", "Le moteur Node ne va pas dans le navigateur.");
const CORE_BROWSER = banImport(
  "^@ashpaw/core/browser$",
  "Seul data/api/engine.worker.ts charge le moteur.",
);
const MARKDOWN = banImport(
  "^(marked|markdown-it|micromark|showdown|snarkdown|commonmark|react-markdown|markdown-to-jsx|remark.*|rehype.*|mdast-.*|@mdx-js/.*)(/|$)",
  "Le Markdown est transformé au build, jamais dans le navigateur.",
);
const WEB_ALWAYS = [CORE_NODE, MARKDOWN];

// Interdit un global, y compris par globalThis, window ou self.
const bannedGlobals = (names, message, properties = []) => ({
  "no-restricted-globals": ["error", ...names.map((name) => ({ name, message }))],
  "no-restricted-properties": [
    "error",
    ...names.flatMap((property) =>
      ["globalThis", "window", "self"].map((object) => ({ object, property, message })),
    ),
    ...properties.map(([object, property]) => ({ object, property, message })),
  ],
});

const syntax = (...rules) => ({ "no-restricted-syntax": ["error", ...rules] });
const NO_DEFAULT_EXPORT = {
  selector: "ExportDefaultDeclaration",
  message: "Exports nommés uniquement.",
};
const NO_CLOCK = {
  selector: "NewExpression[callee.name='Date'][arguments.length=0]",
  message: "L'heure arrive en paramètre.",
};
const DOMAIN = "/(https?:)?\\/\\/[a-z0-9]|\\b[a-z0-9-]+\\.(com|net|org|fr|tv|io|app|dev|be)\\b/i";
const NO_REMOTE_IMPORT = {
  selector: "ImportExpression:not([source.type='Literal'])",
  message: "import() prend un chemin local écrit en toutes lettres.",
};
const NO_DOMAIN = ["Literal[value=", "TemplateElement[value.raw="].map((start) => ({
  selector: `${start}${DOMAIN}]`,
  message: "Aucun nom de domaine dans l'extension : la liste des sites exclus est dans le core.",
}));

// ─── 3. Configuration ───
export default defineConfig(
  {
    ignores: [
      "**/dist/",
      "**/coverage/",
      "docs/",
      "playwright-report/",
      "test-results/",
      "test/lint-fixtures/",
    ],
  },
  js.configs.recommended,
  { linterOptions: { reportUnusedDisableDirectives: "error" } },

  // TypeScript, strict et typé
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        project: ["tsconfig.test.json", "packages/*/tsconfig.json", "apps/*/tsconfig*.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      ...syntax(NO_DEFAULT_EXPORT),
    },
  },
  {
    files: ["**/test/**/*.{ts,tsx}"],
    rules: { "@typescript-eslint/consistent-type-assertions": "off" },
  },
  // Vite, Vitest et Playwright imposent un export par défaut.
  { files: ["**/*.config.ts"], rules: { "no-restricted-syntax": "off" } },
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: { globals: globals.node },
  },

  // Core
  {
    files: ["packages/core/src/{entity,utils}/**/*.ts"],
    rules: {
      ...imports(NODE, SHARP, JSQUASH, ENGINE),
      ...bannedGlobals(
        ["fetch", "console", "document", "self"],
        "entity/ et utils/ sont purs : aucun effet, ni horloge, ni hasard.",
        [
          ["Date", "now"],
          ["Math", "random"],
          ["crypto", "randomUUID"],
          ["crypto", "getRandomValues"],
        ],
      ),
      ...syntax(NO_DEFAULT_EXPORT, NO_CLOCK),
    },
  },
  {
    files: ["packages/core/src/engine/browser/**/*.ts"],
    rules: imports(NODE, SHARP, ENGINE_NODE),
  },
  {
    files: ["packages/core/src/engine/node/**/*.ts"],
    rules: imports(JSQUASH, ENGINE_BROWSER),
  },

  // Serveur
  {
    files: ["apps/api/src/**/*.ts"],
    rules: {
      ...imports(UNDICI),
      ...bannedGlobals(["fetch"], "Le serveur n'appelle rien à l'extérieur."),
    },
  },
  {
    files: ["apps/api/src/routes/**/*.ts"],
    rules: imports(UNDICI, DISK_AND_PROCESS),
  },

  // Extension
  {
    files: ["apps/extension/src/**/*.{ts,tsx}"],
    rules: {
      "no-eval": "error",
      "no-new-func": "error",
      ...syntax(NO_DEFAULT_EXPORT, NO_REMOTE_IMPORT, ...NO_DOMAIN),
    },
  },

  // Site
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
    rules: {
      ...imports(...WEB_ALWAYS, CORE_BROWSER),
      ...bannedGlobals(["fetch", "Worker"], "Réservé à data/api."),
    },
  },
  {
    files: ["apps/web/src/data/api/**/*.ts"],
    rules: { "no-restricted-globals": "off", "no-restricted-properties": "off" },
  },
  {
    files: ["apps/web/src/data/api/engine.worker.ts"],
    rules: imports(...WEB_ALWAYS),
  },
  {
    files: ["apps/web/src/feature/**/*.tsx"],
    ignores: ["**/*-page.tsx", "**/*-form.tsx"],
    rules: imports(...WEB_ALWAYS, CORE_BROWSER, WEB_SERVICE, WEB_API),
  },
  {
    files: ["apps/web/src/shared/ui/**/*.{ts,tsx}"],
    rules: imports(...WEB_ALWAYS, CORE_BROWSER, WEB_DATA, WEB_FEATURE),
  },
  {
    files: ["apps/web/src/utils/**/*.ts"],
    rules: imports(...WEB_ALWAYS, CORE_BROWSER, REACT, WEB_SERVICE, WEB_API),
  },
);
