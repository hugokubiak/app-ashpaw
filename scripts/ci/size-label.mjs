// Sets exactly one "size: …" label on a pull request, from the lines changed.
// Test fixtures, lockfiles and binary files are not counted.
// Usage (CI): GH_TOKEN, PR_NUMBER and REPO set; uses the gh CLI.
// Usage (test): node scripts/ci/size-label.mjs --dry-run < files.json
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const IGNORED = [
  /(^|\/)package-lock\.json$/,
  /^test\/corpus\/files\//,
  /(^|\/)fixtures\//,
  /\.(png|jpe?g|webp|gif|avif|heic|mp4|mov|webm|wasm)$/,
];

export const SIZES = [
  { label: "size: xs", max: 9 },
  { label: "size: s", max: 99 },
  { label: "size: m", max: 399 },
  { label: "size: l", max: 999 },
  { label: "size: xl", max: Infinity },
];

export function countLines(files) {
  return files
    .filter((file) => !IGNORED.some((pattern) => pattern.test(file.path)))
    .reduce((sum, file) => sum + file.additions + file.deletions, 0);
}

export function sizeLabel(lines) {
  return SIZES.find((size) => lines <= size.max).label;
}

function gh(args) {
  return execFileSync("gh", args, { encoding: "utf8" });
}

function main() {
  if (process.argv.includes("--dry-run")) {
    const lines = countLines(JSON.parse(readFileSync(0, "utf8")));
    console.log(`${lines} lines -> ${sizeLabel(lines)}`);
    return;
  }
  const { PR_NUMBER, REPO } = process.env;
  const view = JSON.parse(gh(["pr", "view", PR_NUMBER, "--repo", REPO, "--json", "files,labels"]));
  const lines = countLines(view.files);
  const wanted = sizeLabel(lines);
  const stale = view.labels
    .map((label) => label.name)
    .filter((name) => name.startsWith("size: ") && name !== wanted);
  const args = ["pr", "edit", PR_NUMBER, "--repo", REPO, "--add-label", wanted];
  for (const name of stale) args.push("--remove-label", name);
  gh(args);
  console.log(`${lines} lines -> ${wanted}`);
}

// Runs only when called directly, so that the tests can import the functions above.
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
