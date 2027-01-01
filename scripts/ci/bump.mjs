// Sets one version in every package.json of the monorepo, in the dependencies between its
// packages, and in package-lock.json.
// Usage: npm run bump 1.2.3 (or 1.2.3-beta.1)
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const version = process.argv[2] ?? "";
if (!/^\d+\.\d+\.\d+(-(alpha|beta|rc)\.\d+)?$/.test(version)) {
  console.error(`"${version}" is not X.Y.Z or X.Y.Z-beta.N`);
  process.exit(1);
}

const read = (file) => JSON.parse(readFileSync(file, "utf8"));

const files = ["package.json"];
for (const pattern of read("package.json").workspaces ?? []) {
  // Workspace patterns are "<dir>/*" in this repository.
  const dir = pattern.replace(/\/\*$/, "");
  for (const entry of readdirSync(dir)) {
    const file = join(dir, entry, "package.json");
    if (existsSync(file)) files.push(file);
  }
}

const manifests = files.map((file) => [file, read(file)]);
const names = new Set(manifests.map(([, manifest]) => manifest.name));

for (const [file, manifest] of manifests) {
  manifest.version = version;
  for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
    for (const name of Object.keys(manifest[field] ?? {})) {
      if (names.has(name)) manifest[field][name] = version;
    }
  }
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}

// npm_execpath is set by `npm run`; on Windows, npm itself cannot be spawned without a shell.
const npm = process.env.npm_execpath;
const args = ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"];
if (npm) execFileSync(process.execPath, [npm, ...args], { stdio: "inherit" });
else execFileSync("npm", args, { stdio: "inherit", shell: process.platform === "win32" });

console.log(`${files.length} package.json files set to ${version}.`);
