import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { renderMarkdown } from "../../../build/markdown";
import { buildUpdates } from "../../../build/updates";

let directory = "";

const write = (name: string, text: string): string => {
  const path = join(directory, name);
  writeFileSync(path, text);
  return path;
};
const build = (): string =>
  buildUpdates({ directory, changelog: write("journal.txt", "## [0.2.0]\n\n### Added\n\n- b\n") });

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "ashpaw-updates-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

test("un article ajouté apparaît, le plus récent d'abord", () => {
  expect(build()).toContain("releases = []");
  write("0.1.md", "---\ndate: 2026-10-01\ntitre: un\n---\n## son\n");
  write("0.2.md", "---\ndate: 2026-10-02\ntitre: deux\nbannière: deux.webp\n---\ntexte\n");
  const code = build();
  expect(code.indexOf('"0.2"')).toBeLessThan(code.indexOf('"0.1"'));
  expect(code).toContain("<h3>son</h3>");
  expect(code).toContain("<h4>Added</h4>");
  expect(code).toMatch(/import banner0 from ".*\/deux\.webp";/);
  expect(code).toContain("banner: banner0");
});

test("un article mal écrit arrête le build, avec son nom", () => {
  write("0.1.md", "sans en-tête");
  expect(build).toThrow("0.1.md: no-header");
});

test("un lien externe s'ouvre à part, un lien du site non", () => {
  expect(renderMarkdown("[a](https://example.com)")).toContain(
    '<a href="https://example.com" target="_blank" rel="noopener noreferrer">a</a>',
  );
  expect(renderMarkdown("[a](/reglages)")).toContain('<a href="/reglages">a</a>');
});
