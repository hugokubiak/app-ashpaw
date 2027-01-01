// Un fichier déposé : où en est son traitement, et sa vie, de la création au changement de mode. Ne
// garde que des faits : gains, libellés et totaux se calculent dans view.ts.
//
// Sections : 1. Imports · 2. Types sûrs · 3. Fonctions exportées

// ─── 1. Imports ───
import {
  DEFAULT_VIDEO_OUTPUT,
  planRoute,
  type CompressedImage,
  type Dimensions,
  type FileReject,
  type ImageOutput,
  type MediaKind,
  type MetadataKind,
  type Mode,
  type Result,
  type VideoOutput,
} from "@ashpaw/core";

// ─── 2. Types sûrs ───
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

// ─── 3. Fonctions exportées ───
export type NewFile = {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly kind: Result<MediaKind, FileReject>;
};

/** Un format jamais pris en charge est refusé dès le dépôt, sans attendre son tour. */
export function createJob({ id, name, size, kind }: NewFile, mode: Mode): FileJob {
  const job = { id, name, size, mode, hasOwnMode: false, format: kind.ok ? kind.value : null };
  const route = kind.ok ? planRoute(kind.value) : kind;
  if (!route.ok) return { ...job, output: "webp", status: { kind: "failed", error: route.error } };
  if (route.value.media === "video") {
    const error: FileReject = { kind: "no-decoder", format: route.value.format };
    return { ...job, output: DEFAULT_VIDEO_OUTPUT, status: { kind: "failed", error } };
  }
  return { ...job, output: "webp", status: { kind: "waiting" } };
}

export function finishJob(job: FileJob, result: Result<CompressedImage, FileReject>): FileJob {
  if (!result.ok) return { ...job, status: { kind: "failed", error: result.error } };
  const { kept, before, after, removedMetadata } = result.value;
  return {
    ...job,
    status: {
      kind: "finished",
      outcome: { kept, size: after.size, before, after, removedMetadata },
    },
  };
}

/** Un fichier en attente suit le nouveau mode. Un fichier terminé attend une demande. */
export const changeMode = (job: FileJob, mode: Mode): FileJob => ({
  ...job,
  mode: job.status.kind === "waiting" ? mode : job.mode,
  hasOwnMode: false,
});

/** Terminé dans un autre mode que celui choisi maintenant, sans que ce soit voulu. */
export const isOutdated = (job: FileJob, mode: Mode): boolean =>
  job.status.kind === "finished" && job.mode !== mode && !job.hasOwnMode;

export const restartJob = (job: FileJob, mode: Mode): FileJob => ({
  ...job,
  mode,
  hasOwnMode: false,
  status: { kind: "waiting" },
});

/** Remplace le résultat d'un seul fichier par celui d'un autre mode. */
export const applyTrial = (job: FileJob, mode: Mode, outcome: JobOutcome): FileJob => ({
  ...job,
  mode,
  hasOwnMode: true,
  status: { kind: "finished", outcome },
});
