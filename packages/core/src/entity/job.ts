// Un fichier déposé, et où en est son traitement. Ne garde que des faits : gains, libellés et
// totaux se calculent dans utils/view.ts.
//
// Sections : 1. Imports · 2. Types sûrs

// ─── 1. Imports ───
import type { MetadataKind } from "./image.js";
import type { ImageOutput, MediaKind, VideoOutput } from "./media.js";
import type { Mode } from "./mode.js";
import type { FileReject } from "./reject.js";

// ─── 2. Types sûrs ───
export type Dimensions = { readonly width: number; readonly height: number };

export type JobOutcome = {
  /** `original` : le résultat n'était pas plus léger, le fichier de départ est rendu. */
  readonly kept: "result" | "original";
  readonly size: number;
  readonly before: Dimensions;
  readonly after: Dimensions;
  readonly removedMetadata: readonly MetadataKind[];
};

export type JobStatus =
  | { readonly kind: "waiting" }
  /** De 0 à 1, `null` quand l'avancement est inconnu. */
  | { readonly kind: "running"; readonly progress: number | null }
  | { readonly kind: "finished"; readonly outcome: JobOutcome }
  | { readonly kind: "failed"; readonly error: FileReject };

export type FileJob = {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly mode: Mode;
  /** Mode choisi pour ce fichier seul, depuis la comparaison. */
  readonly hasOwnMode: boolean;
  /** `null` si le contenu n'a pas été reconnu. */
  readonly format: MediaKind | null;
  readonly output: ImageOutput | VideoOutput;
  readonly status: JobStatus;
};

/** Résultats de la même image dans d'autres modes. `failed` : la compression a échoué. */
export type Trials = Readonly<Partial<Record<Mode, JobOutcome | "failed">>>;
