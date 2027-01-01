import { expect, test } from "vitest";
import { checkSections } from "../scripts/ci/check-sections.mjs";

const file = (sections, titles) =>
  [
    "// Ce que fait le fichier.",
    "//",
    ...(sections === null ? [] : [`// Sections : ${sections}`]),
    "",
    ...titles.map((title) => `// ─── ${title} ───\nconst x = 1;\n`),
  ].join("\n");

test("un fichier sans titre, ou aux titres dans l'ordre, passe", () => {
  expect(checkSections("export const x = 1;\n")).toEqual([]);
  expect(checkSections(file("Imports · Composant", ["Imports", "Composant"]))).toEqual([]);
  expect(checkSections(file("Imports\n// · Composant", ["Imports", "Composant"]))).toEqual([]);
});

test.each([
  ["un titre numéroté", file("1. Imports", ["1. Imports"]), 'unknown title "1. Imports"'],
  ["un titre inconnu", file("Divers", ["Divers"]), 'unknown title "Divers"'],
  ["un mauvais ordre", file("Types · Imports", ["Types", "Imports"]), "expected order: Imports"],
  ["un titre en double", file("Types · Types", ["Types", "Types"]), "expected order: Types"],
  ["une ligne Sections absente", file(null, ["Imports"]), "no "],
  ["une ligne Sections fausse", file("Imports", ["Imports", "Types"]), '"Sections" lists Imports'],
  ["une ligne Sections sans titre", file("Imports", []), '"Sections" lists Imports'],
])("%s est refusé", (_name, content, problem) => {
  expect(checkSections(content)[0]).toContain(problem);
});
