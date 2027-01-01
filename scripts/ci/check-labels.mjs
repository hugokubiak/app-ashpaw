// Fails when a label used by labeler.yml, release.yml, dependabot.yml or an issue template
// is missing from .github/labels.yml, or when labels.yml has duplicates or bad colors.
// Needs the `yaml` package (devDependency of the root package.json).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";

const read = (path) => parse(readFileSync(path, "utf8"));
const errors = [];

const labels = read(".github/labels.yml");
const names = new Set();
for (const label of labels) {
  if (names.has(label.name)) errors.push(`labels.yml: "${label.name}" is defined twice`);
  names.add(label.name);
  if (!/^[0-9a-f]{6}$/.test(String(label.color)))
    errors.push(`labels.yml: "${label.name}" has an invalid color`);
  if (!label.description) errors.push(`labels.yml: "${label.name}" has no description`);
}

const used = [];
for (const name of Object.keys(read(".github/labeler.yml"))) used.push(["labeler.yml", name]);
for (const category of read(".github/release.yml").changelog.categories) {
  for (const name of category.labels) if (name !== "*") used.push(["release.yml", name]);
}
for (const name of read(".github/release.yml").changelog.exclude.labels)
  used.push(["release.yml", name]);
for (const update of read(".github/dependabot.yml").updates) {
  for (const name of update.labels ?? []) used.push(["dependabot.yml", name]);
}
const templates = ".github/ISSUE_TEMPLATE";
if (existsSync(templates)) {
  for (const file of readdirSync(templates).filter(
    (f) => f.endsWith(".yml") && f !== "config.yml",
  )) {
    for (const name of read(`${templates}/${file}`).labels ?? []) used.push([file, name]);
  }
}

for (const [file, name] of used) {
  if (!names.has(name)) errors.push(`${file}: label "${name}" is not defined in labels.yml`);
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`${names.size} labels, ${used.length} uses, all defined.`);
