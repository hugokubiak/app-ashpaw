import { describe, expect, test } from "vitest";
import {
  findChanges,
  findRelease,
  formatDate,
  prepareReleaseSource,
  type Release,
  sortReleases,
} from "../../../../src/features/updates/release";

const article = (...header: string[]): string => `---\n${header.join("\n")}\n---\n\ntexte\n`;

describe("prepareReleaseSource", () => {
  test("lit l'en-tête, même avec des deux-points ou des fins de ligne Windows", () => {
    const text = article("date: 2026-10-28", "titre: zoom : enfin", "bannière: zoom.webp");
    const value = { date: "2026-10-28", title: "zoom : enfin", banner: "zoom.webp" };
    expect(prepareReleaseSource(text)).toMatchObject({ ok: true, value });
    expect(prepareReleaseSource(text.replaceAll("\n", "\r\n"))).toMatchObject({ ok: true, value });
  });

  test("sans image, la bannière par défaut", () => {
    const result = prepareReleaseSource(article("date: 2026-10-28", "titre: zoom"));
    expect(result).toMatchObject({ ok: true, value: { banner: null } });
  });

  test.each([
    ["no-header", "# zoom"],
    ["invalid-date", article("titre: zoom")],
    ["invalid-date", article("date: 28/10/2026", "titre: zoom")],
    ["invalid-date", article("date: 2026-02-31", "titre: zoom")],
    ["no-title", article("date: 2026-10-28")],
  ])("%s", (kind, text) => {
    expect(prepareReleaseSource(text)).toEqual({ ok: false, error: { kind } });
  });
});

test("findChanges ne prend que la bonne version", () => {
  const changelog =
    "# Changelog\n\n## [Unreleased]\n\n- a\n\n## [0.3.0] - 2026-10-28\n\n### Added\n\n- b\n\n## [0.0.1]\n\n- c\n";
  expect(findChanges(changelog, "0.3")).toBe("### Added\n\n- b");
  expect(findChanges(changelog, "0.0.1")).toBe("- c");
  expect(findChanges(changelog, "0.30")).toBeNull();
  expect(findChanges(changelog, "0.0")).toBeNull();
});

test("la plus récente d'abord, en comparant des nombres", () => {
  const versions = ["0.9", "0.10", "1.0", "0.0.1"].map((version) => ({ version }));
  expect(sortReleases(versions).map(({ version }) => version)).toEqual([
    "1.0",
    "0.10",
    "0.9",
    "0.0.1",
  ]);
});

test("une préversion passe avant sa version finale", () => {
  const versions = ["1.0.0-beta.2", "1.0.0", "1.0.0-beta.10", "1.0.0-alpha.1", "0.9"];
  const sorted = sortReleases(versions.map((version) => ({ version })));
  expect(sorted.map(({ version }) => version)).toEqual([
    "1.0.0",
    "1.0.0-beta.10",
    "1.0.0-beta.2",
    "1.0.0-alpha.1",
    "0.9",
  ]);
});

test("une version à deux nombres se compare aux préversions et aux correctifs", () => {
  const versions = ["1.0-beta.1", "1.0", "1.0.1", "1.0.0-rc.1"].map((version) => ({ version }));
  expect(sortReleases(versions).map(({ version }) => version)).toEqual([
    "1.0.1",
    "1.0",
    "1.0.0-rc.1",
    "1.0-beta.1",
  ]);
});

test("findRelease donne l'article et ses voisins", () => {
  const release = (version: string): Release => ({
    version,
    date: "2026-10-28",
    title: version,
    banner: null,
    html: "",
    changesHtml: null,
  });
  const releases = ["0.3", "0.2", "0.1"].map(release);
  const neighbours = (version?: string) => {
    const found = findRelease(releases, version);
    return found && [found.previous, found.release.version, found.next];
  };
  expect(neighbours()).toEqual(["0.2", "0.3", null]);
  expect(neighbours("0.2")).toEqual(["0.1", "0.2", "0.3"]);
  expect(neighbours("0.1")).toEqual([null, "0.1", "0.2"]);
  expect(neighbours("9")).toBeNull();
  expect(findRelease([], undefined)).toBeNull();
});

test("la date s'écrit en toutes lettres, sans décalage de fuseau", () => {
  expect(formatDate("2026-10-01", "fr")).toBe("1 octobre 2026");
});
