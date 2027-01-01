// Règles de lint du monorepo.
//
// Sections : Imports · Constantes · Configuration
//
// Une règle ESLint définie deux fois pour un même fichier garde la dernière définition, sans
// fusion. Chaque bloc de frontière liste donc tout ce qui est interdit à ses fichiers.

// ─── Imports ───
import { builtinModules } from "node:module";
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

// ─── Constantes ───
const banImport = (regex, message) => ({ regex, message });
const imports = (...patterns) => ({ "no-restricted-imports": ["error", { patterns }] });

const NODE = banImport(
  `^node:|^(${builtinModules.filter((name) => !name.startsWith("_")).join("|")})(/|$)`,
  "Aucun module Node ici.",
);
const SHARP = banImport("^sharp(/|$)", "sharp est réservé à engine/node.");
const JSQUASH = banImport("^@jsquash/", "jsquash est réservé à engine/browser.");
const ENGINE = banImport("(^|/)engine(/|$)", "Le core pur ne dépend pas de engine/.");
const ENGINE_NODE = banImport("^\\.\\.?/(.*/)?node(/|$|\\.)", "engine/browser ignore engine/node.");
const ENGINE_BROWSER = banImport(
  "^\\.\\.?/(.*/)?browser(/|$|\\.)",
  "engine/node ignore engine/browser.",
);
const WEB_STORE = banImport(
  "\\.store$",
  "Seuls *-page.tsx, *-form.tsx, les stores et les services lisent un store.",
);
const WEB_SERVICE = banImport(
  "\\.service$",
  "Seuls *-page.tsx, *-form.tsx, les stores et les services appellent un service.",
);
const WEB_PLATFORM = banImport(
  "(^|/)platform(/|$)",
  "Seuls les stores et les services appellent shared/platform.",
);
const WEB_FEATURES = banImport("(^|/)features(/|$)", "shared/ ne dépend pas de features/.");
const REACT = banImport("^react(-dom)?(/|$)", "Un .ts sans suffixe est pur, donc sans React.");
const CORE_NODE = banImport("^@ashpaw/core/node$", "Le moteur Node ne va pas dans le navigateur.");
const CORE_BROWSER = banImport(
  "^@ashpaw/core/browser$",
  "Seul shared/platform/engine.worker.ts charge le moteur.",
);
const MARKDOWN = banImport(
  "^(marked|markdown-it|micromark|showdown|snarkdown|commonmark|react-markdown|markdown-to-jsx|remark.*|rehype.*|mdast-.*|@mdx-js/.*)(/|$)",
  "Le Markdown est transformé au build, jamais dans le navigateur.",
);
const WEB_ALWAYS = [CORE_NODE, MARKDOWN];
const WEB_EFFECTS = [WEB_STORE, WEB_SERVICE, WEB_PLATFORM];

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

const IMPURE_PROPERTIES = [
  ["Date", "now"],
  ["Math", "random"],
  ["crypto", "randomUUID"],
  ["crypto", "getRandomValues"],
];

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

// ─── Configuration ───
export default defineConfig(
  {
    ignores: [
      "**/dist/",
      "**/coverage/",
      "docs/",
      "playwright-report/",
      "test-results/",
      "calibration/",
      "test/lint-fixtures/",
    ],
  },
  js.configs.recommended,
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  {
    // Node, paquets, autres dossiers, même dossier, styles. `npm run lint -- --fix` les range.
    plugins: { "simple-import-sort": simpleImportSort },
    rules: {
      "simple-import-sort/imports": [
        "error",
        { groups: [["^node:", "^", "^@ashpaw/", "^\\.\\.", "^\\.", "\\.css$"]] },
      ],
      "simple-import-sort/exports": "off",
    },
  },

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
    // Tout le core est pur, sauf le moteur et les trois entrées.
    files: ["packages/core/src/**/*.ts"],
    ignores: ["packages/core/src/engine/**", "packages/core/src/{index,browser,node}.ts"],
    rules: {
      ...imports(NODE, SHARP, JSQUASH, ENGINE),
      ...bannedGlobals(
        ["fetch", "console", "document", "self"],
        "Le core est pur : aucun effet, ni horloge, ni hasard.",
        IMPURE_PROPERTIES,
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
      ...bannedGlobals(
        ["fetch", "Worker"],
        "Le site n'envoie rien, et seul shared/platform crée un Worker.",
      ),
    },
  },
  {
    // Composants dumb : tous, sauf les pages et les formulaires.
    files: ["apps/web/src/features/**/*.tsx"],
    ignores: ["**/*-page.tsx", "**/*-form.tsx"],
    rules: imports(...WEB_ALWAYS, CORE_BROWSER, ...WEB_EFFECTS),
  },
  {
    files: ["apps/web/src/shared/**/*.{ts,tsx}"],
    rules: imports(...WEB_ALWAYS, CORE_BROWSER, WEB_FEATURES),
  },
  {
    files: ["apps/web/src/shared/ui/**/*.{ts,tsx}"],
    rules: imports(...WEB_ALWAYS, CORE_BROWSER, WEB_FEATURES, ...WEB_EFFECTS),
  },
  {
    files: ["apps/web/src/shared/platform/**/*.ts"],
    rules: bannedGlobals(["fetch"], "Le site n'envoie rien : aucun fichier ne quitte l'appareil."),
  },
  {
    files: ["apps/web/src/shared/platform/engine.worker.ts"],
    rules: imports(...WEB_ALWAYS, WEB_FEATURES),
  },
  {
    // Le suffixe dit ce que fait un fichier : .store.ts un état, .service.ts des effets. Sans
    // suffixe, il est pur.
    files: ["apps/web/src/features/**/*.ts", "apps/web/src/shared/lib/**/*.ts"],
    ignores: ["**/*.store.ts", "**/*.service.ts"],
    rules: {
      ...imports(...WEB_ALWAYS, CORE_BROWSER, REACT, ...WEB_EFFECTS),
      ...bannedGlobals(
        ["fetch", "Worker", "console", "document", "self"],
        "Un .ts sans suffixe est pur : aucun effet, ni horloge, ni hasard.",
        IMPURE_PROPERTIES,
      ),
      ...syntax(NO_DEFAULT_EXPORT, NO_CLOCK),
    },
  },
  {
    files: ["apps/web/src/shared/lib/**/*.ts"],
    rules: imports(...WEB_ALWAYS, CORE_BROWSER, REACT, WEB_FEATURES, ...WEB_EFFECTS),
  },
  {
    files: ["apps/web/src/texts/**/*.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "(^|/)features(/|$)",
              message: "texts/ n'importe des features/ que des types.",
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },
);
