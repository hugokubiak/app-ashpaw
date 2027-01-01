// Fails when the section titles of a source file are unknown, numbered, out of order, or differ
// from the "Sections" line in its header. A file without any title is fine.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Every title a file can use, in the only order allowed. */
export const ORDER = [
  "Imports",
  "Dto",
  "Types",
  "Props",
  "Constantes",
  "État privé",
  "État en mémoire",
  "Préparation",
  "Hooks de lecture",
  "Actions",
  "Fonctions exportées",
  "Composant",
  "Configuration",
  "Fonctions privées",
];

const TITLE = /^\/\/ ─── (.+) ───$/;

/** The problems of one file, as sentences. */
export function checkSections(content) {
  const lines = content.split(/\r?\n/);
  const titles = lines.flatMap((line) => TITLE.exec(line)?.[1] ?? []);
  const start = lines.findIndex((line) => line.startsWith("// Sections : "));
  if (titles.length === 0 && start === -1) return [];
  if (start === -1) return ['no "// Sections : …" line in the header'];

  // The list goes on over the next lines that start with a separator.
  let header = lines[start].slice("// Sections : ".length);
  for (let i = start + 1; lines[i]?.startsWith("// · "); i += 1) header += lines[i].slice(2);
  const listed = header.split("·").map((title) => title.trim());

  const problems = titles
    .filter((title) => !ORDER.includes(title))
    .map((title) => `unknown title "${title}"`);
  const sorted = ORDER.filter((title) => titles.includes(title));
  if (problems.length === 0 && titles.join() !== sorted.join()) {
    problems.push(`expected order: ${sorted.join(" · ")}`);
  }
  if (listed.join() !== titles.join()) {
    problems.push(`"Sections" lists ${listed.join(" · ")}, the file has ${titles.join(" · ")}`);
  }
  return problems;
}

function main() {
  const files = execFileSync("git", ["ls-files", "-z", "*.ts", "*.tsx", "*.mjs", "*.js"], {
    encoding: "utf8",
  })
    .split("\0")
    // This script and its test contain titles as data.
    .filter((file) => file !== "" && !file.includes("check-sections"));
  const hits = files.flatMap((file) =>
    checkSections(readFileSync(file, "utf8")).map((problem) => `${file}: ${problem}`),
  );
  if (hits.length === 0) return;
  console.error(`Section titles to fix. Allowed, in this order:\n  ${ORDER.join(" · ")}\n`);
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}

// Runs only when called directly, so that the tests can import the function above.
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
