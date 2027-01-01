// Vie d'un fichier déposé : création, résultat, changement de mode.
//
// Sections : 1. Imports · 2. Constantes locales (aucune ici) · 3. Préparation (aucune ici)
// · 4. Fonctions exportées

// ─── 1. Imports ───
import type { CompressedImage } from "../entity/image.js";
import type { FileJob, JobOutcome } from "../entity/job.js";
import { DEFAULT_VIDEO_OUTPUT, type MediaKind } from "../entity/media.js";
import type { Mode } from "../entity/mode.js";
import type { FileReject } from "../entity/reject.js";
import { planRoute } from "./plan.js";
import type { Result } from "./result.js";

// ─── 4. Fonctions exportées ───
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
