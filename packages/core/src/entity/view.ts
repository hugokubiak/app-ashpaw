// Ce qu'un écran affiche, déjà calculé et mis en forme.
//
// Sections : 1. Imports · 2. Types sûrs

// ─── 1. Imports ───
import type { MetadataKind } from "./image.js";
import type { Mode } from "./mode.js";
import type { FileReject } from "./reject.js";

// ─── 2. Types sûrs ───
export type ViewStatus =
  "waiting" | "running" | "done" | "kept-original" | "failed" | "unsupported";

/** Poids avant et après, et leur rapport. */
export type WeightView = {
  /** « 10,7 Mo » */
  readonly before: string;
  /** « 1,3 Mo » */
  readonly after: string;
  /** « −88 % » */
  readonly gain: string;
  /** Partie pleine de la barre de poids, de 0 à 1. */
  readonly ratio: number;
};

export type FileView = {
  readonly id: string;
  readonly name: string;
  readonly mode: Mode;
  readonly status: ViewStatus;
  /** « PNG → WEBP », ou le format seul quand le fichier ne change pas. */
  readonly conversion: string;
  /** « 10,7 Mo → 1,3 Mo », ou le poids seul tant que le résultat n'existe pas. */
  readonly weight: string;
  /** `null` tant que le résultat n'existe pas. */
  readonly result: FileResultView | null;
  readonly progress: number | null;
  /** À traduire en texte par l'écran. */
  readonly error: FileReject | null;
};

export type FileResultView = {
  /** Nom du fichier à télécharger, unique dans la file. */
  readonly name: string;
  readonly weight: WeightView;
  /** « 4032 × 3024 » */
  readonly dimensionsBefore: string;
  readonly dimensionsAfter: string;
  readonly removedMetadata: readonly MetadataKind[];
};

/** Une tour du panneau de gain : hauteurs de 0 à 1, rapportées au fichier le plus lourd. */
export type TowerView = {
  readonly id: string;
  readonly name: string;
  readonly before: number;
  /** `null` tant que le résultat n'existe pas. */
  readonly after: number | null;
};

export type QueueView = {
  readonly files: readonly FileView[];
  readonly doneCount: number;
  readonly totalCount: number;
  /** Total des fichiers qui ont un résultat, `null` s'il n'y en a aucun. */
  readonly total: (WeightView & { readonly saved: string }) | null;
  /** Les fichiers les plus lourds, dans l'ordre de la file. */
  readonly towers: readonly TowerView[];
};

/** Un des trois modes, pour une seule image. */
export type ModeChoiceView = {
  readonly mode: Mode;
  readonly status: "current" | "ready" | "pending" | "failed";
  /** `null` tant que le poids n'est pas connu. */
  readonly weight: string | null;
  readonly gain: string | null;
};

export type ComparisonView = {
  readonly file: FileView;
  readonly result: FileResultView;
  readonly choices: readonly ModeChoiceView[];
  /** Place parmi les fichiers comparables, à partir de 1. */
  readonly position: number;
  readonly count: number;
  readonly previousId: string | null;
  readonly nextId: string | null;
};
