// Essais des autres modes sur le fichier ouvert dans la comparaison.
//
// Sections : 1. Imports · 2. État en mémoire · 3. Actions

// ─── 1. Imports ───
import { MODES, type Mode } from "@ashpaw/core";
import { applyTrial, type FileJob } from "./job";
import { readQueue, updateJob } from "./queue.store";
import { readResult, readTrial, saveResult, saveTrial } from "./results.service";

// ─── 2. État en mémoire ───
/** Fichier ouvert dans la comparaison : ses autres modes sont essayés quand la file est vide. */
let comparedId: string | null = null;

// ─── 3. Actions ───
export function setCompared(id: string): void {
  comparedId = id;
}

export function closeComparison(): void {
  comparedId = null;
}

/** Le prochain mode à essayer, `null` s'il n'y a rien à faire. */
export function nextTrial(): { readonly job: FileJob; readonly mode: Mode } | null {
  const { jobs, trials } = readQueue();
  const job = jobs.find(({ id }) => id === comparedId);
  if (job?.status.kind !== "finished") return null;
  const tried = trials[job.id] ?? {};
  const mode = MODES.find((other) => other !== job.mode && tried[other] === undefined);
  return mode === undefined ? null : { job, mode };
}

/** Garde pour ce seul fichier le résultat d'un autre mode, déjà calculé. */
export function chooseTrial(id: string, mode: Mode): void {
  const { jobs, trials } = readQueue();
  const job = jobs.find((candidate) => candidate.id === id);
  const outcome = trials[id]?.[mode];
  const blob = readTrial(id, mode);
  const previous = readResult(id);
  if (job?.status.kind !== "finished" || previous === undefined || blob === undefined) return;
  if (outcome === undefined || outcome === "failed") return;
  // Le résultat remplacé devient un essai : revenir en arrière est immédiat.
  saveTrial(id, job.mode, job.status.outcome, previous);
  saveResult(id, blob);
  updateJob(applyTrial(job, mode, outcome));
}
