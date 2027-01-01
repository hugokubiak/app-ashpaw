// Les versions présentées dans Nouveautés : lecture d'un article, ordre et voisins.
//
// Sections : Imports · Dto · Types · Préparation · Fonctions exportées
// · Fonctions privées

// ─── Imports ───
import { err, ok, type Result } from "@ashpaw/core";

// ─── Dto ───
type ReleaseDto = Readonly<Partial<Record<string, string>>>;

// ─── Types ───
/** Un article, tel qu'il est écrit. */
export type ReleaseSource = {
  /** Au format AAAA-MM-JJ. */
  readonly date: string;
  readonly title: string;
  /** Nom de l'image rangée à côté de l'article, `null` pour la bannière par défaut. */
  readonly banner: string | null;
  readonly markdown: string;
};

/** Un article prêt à afficher, construit au build. */
export type Release = {
  /** « 0.3 », aussi dans l'adresse. */
  readonly version: string;
  readonly date: string;
  readonly title: string;
  readonly banner: string | null;
  readonly html: string;
  /** Liste technique de cette version, `null` si le journal n'en parle pas. */
  readonly changesHtml: string | null;
};

export type ReleaseReject = { readonly kind: "no-header" | "invalid-date" | "no-title" };

// ─── Préparation ───
/** L'en-tête est entre deux lignes `---`, avec un champ par ligne : date, titre, bannière. */
export function prepareReleaseSource(text: string): Result<ReleaseSource, ReleaseReject> {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text);
  if (match === null) return err({ kind: "no-header" });
  const [, header = "", markdown = ""] = match;
  const dto: ReleaseDto = Object.fromEntries(
    header.split(/\r?\n/).map((line) => {
      const colon = line.indexOf(":");
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
    }),
  );
  const { date = "", titre: title = "", bannière: banner = "" } = dto;
  if (!isDate(date)) return err({ kind: "invalid-date" });
  if (title === "") return err({ kind: "no-title" });
  return ok({ date, title, banner: banner === "" ? null : banner, markdown });
}

/** Refuse aussi une date impossible, comme le 31 février. */
function isDate(date: string): boolean {
  const time = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date);
}

// ─── Fonctions exportées ───
/** La partie de CHANGELOG.md qui parle de cette version : `0.3` correspond à `0.3.0`. */
export function findChanges(changelog: string, version: string): string | null {
  const parts = changelog.split(/^## /m).slice(1);
  const part = parts.find((candidate) => {
    const name = /^\[([^\]]+)\]/.exec(candidate)?.[1];
    return name === version || name === `${version}.0`;
  });
  const body = part?.slice(part.indexOf("\n")).trim() ?? "";
  return body === "" ? null : body;
}

/** La plus récente d'abord. `0.10` vient après `0.9`, et `1.0.0` après `1.0.0-beta.1`. */
export const sortReleases = <T extends { readonly version: string }>(
  releases: readonly T[],
): readonly T[] => releases.toSorted((a, b) => compareVersions(b.version, a.version));

/** Sans version demandée, la plus récente. `null` si elle n'existe pas. */
export function findRelease(
  releases: readonly Release[],
  version: string | undefined,
): {
  readonly release: Release;
  readonly previous: string | null;
  readonly next: string | null;
} | null {
  const index = version === undefined ? 0 : releases.findIndex((one) => one.version === version);
  const release = releases[index];
  if (release === undefined) return null;
  return {
    release,
    previous: releases[index + 1]?.version ?? null,
    next: releases[index - 1]?.version ?? null,
  };
}

/** « 28 octobre 2026 » */
export const formatDate = (date: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));

// ─── Fonctions privées ───
/** Une préversion précède sa version finale. */
function compareVersions(a: string, b: string): number {
  const [numbersA = "", labelA] = a.split(/-(.*)/);
  const [numbersB = "", labelB] = b.split(/-(.*)/);
  const numbers = compareNumeric(toFullVersion(numbersA), toFullVersion(numbersB));
  if (numbers !== 0 || labelA === labelB) return numbers;
  if (labelA === undefined) return 1;
  if (labelB === undefined) return -1;
  return compareNumeric(labelA, labelB);
}

/** `0.3` désigne la même version que `0.3.0`. */
const toFullVersion = (version: string): string =>
  version.split(".").length === 2 ? `${version}.0` : version;

const compareNumeric = (a: string, b: string): number =>
  a.localeCompare(b, "en", { numeric: true });
