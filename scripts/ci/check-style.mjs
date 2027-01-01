// Fails when a file tracked by git contains an em dash (U+2014).
// The character is written as an escape so this file does not contain it.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const EM_DASH = "\u2014";

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);

const hits = [];
for (const file of files) {
  let content;
  try {
    content = readFileSync(file);
  } catch {
    continue;
  }
  // Binary files (images, fonts) contain NUL bytes; they are skipped.
  if (content.includes(0)) continue;
  content
    .toString("utf8")
    .split("\n")
    .forEach((line, index) => {
      if (line.includes(EM_DASH)) hits.push(`${file}:${index + 1}`);
    });
}

if (hits.length > 0) {
  console.error("Em dash (U+2014) found, replace it with a comma or a period:");
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}
