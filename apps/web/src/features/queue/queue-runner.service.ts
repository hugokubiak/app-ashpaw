// La boucle de travail : un fichier à la fois, dans l'ordre de dépôt, puis les essais de la
// comparaison ouverte.
//
// Sections : 1. Imports · 2. État en mémoire · 3. Actions · 4. Fonctions privées

// ─── 1. Imports ───
import { err, type CompressedImage, type Mode } from "@ashpaw/core";
import { EngineStoppedError, compressImage } from "../../shared/platform/engine";
import { readSettings } from "../settings/settings.store";
import { finishJob, type FileJob } from "./job";
import { readQueue, setTrial, updateJob } from "./queue.store";
import { readSource, saveResult, saveTrial } from "./results.service";
import { nextTrial, setCompared } from "./trials.service";

// ─── 2. État en mémoire ───
let isRunning = false;

// ─── 3. Actions ───
/** Sans effet si la boucle tourne déjà : elle prendra les nouveaux fichiers à leur tour. */
export async function runQueue(): Promise<void> {
  if (isRunning) return;
  isRunning = true;
  try {
    for (let task = nextTask(); task !== null; task = nextTask()) await task();
  } finally {
    isRunning = false;
  }
}

/** Essaie les deux autres modes sur ce fichier, une fois la file traitée. */
export function openComparison(id: string): void {
  setCompared(id);
  void runQueue();
}

// ─── 4. Fonctions privées ───
function nextTask(): (() => Promise<void>) | null {
  const waiting = readQueue().jobs.find(({ status }) => status.kind === "waiting");
  if (waiting !== undefined) return () => runJob(waiting);
  const trial = nextTrial();
  return trial === null ? null : () => runTrial(trial.job, trial.mode);
}

async function runJob(job: FileJob): Promise<void> {
  updateJob({ ...job, status: { kind: "running", progress: null } });
  try {
    const finished = await compress(job, job.mode);
    if (finished === null) return;
    if (finished.result.ok) saveResult(job.id, toBlob(job, finished.result.value));
    updateJob(finished.job);
  } catch (error) {
    if (error instanceof EngineStoppedError) return;
    const kind = error instanceof DOMException ? "unreadable" : "crashed";
    updateJob(finishJob(job, err({ kind })));
  }
}

async function runTrial(job: FileJob, mode: Mode): Promise<void> {
  try {
    const finished = await compress(job, mode);
    if (finished === null) return;
    if (finished.result.ok && finished.job.status.kind === "finished") {
      saveTrial(job.id, mode, finished.job.status.outcome, toBlob(job, finished.result.value));
    } else {
      setTrial(job.id, mode, "failed");
    }
  } catch (error) {
    if (!(error instanceof EngineStoppedError)) setTrial(job.id, mode, "failed");
  }
}

/** `null` si le fichier a été retiré pendant la lecture, ou pendant le travail. */
async function compress(job: FileJob, mode: Mode) {
  const file = readSource(job.id);
  if (file === undefined) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (readSource(job.id) === undefined) return null;
  const { keepLighterOriginal } = readSettings();
  const result = await compressImage(bytes, mode, { keepLighterOriginal });
  return readSource(job.id) === undefined ? null : { result, job: finishJob(job, result) };
}

const toBlob = (job: FileJob, { kept, bytes }: CompressedImage): Blob =>
  new Blob([bytes], {
    type: kept === "result" ? `image/${job.output}` : (readSource(job.id)?.type ?? ""),
  });
