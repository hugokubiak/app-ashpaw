// Fails when the release tag (vX.Y.Z) does not match the version of the root package.json
// and of every workspace package.json (one version for the whole monorepo).
// Usage: node scripts/ci/check-version.mjs v1.2.3
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const tag = process.argv[2] ?? "";
const tagVersion = tag.replace(/^v/, "");

const root = JSON.parse(readFileSync("package.json", "utf8"));
const manifests = [["package.json", root.version]];

for (const pattern of root.workspaces ?? []) {
  // Workspace patterns are "<dir>/*" in this repository.
  const dir = pattern.replace(/\/\*$/, "");
  if (!existsSync(dir)) continue;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name, "package.json");
    if (entry.isDirectory() && existsSync(file)) {
      manifests.push([file, JSON.parse(readFileSync(file, "utf8")).version]);
    }
  }
}

const mismatches = manifests.filter(([, version]) => version !== tagVersion);

if (tagVersion === "" || mismatches.length > 0) {
  console.error(`Tag ${tag} does not match:`);
  for (const [file, version] of mismatches) console.error(`  ${file} version is ${version}`);
  process.exit(1);
}
console.log(`Tag ${tag} matches ${manifests.length} package.json files.`);
