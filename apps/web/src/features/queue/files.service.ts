// Ce que l'utilisateur fait des fichiers de la file : déposer, répondre, retirer, recompresser.
//
// Sections : 1. Imports · 2. État en mémoire · 3. Actions · 4. Fonctions privées

// ─── 1. Imports ───
import {
  SNIFF_LENGTH,
  countFrames,
  err,
  sniffKind,
  type FileReject,
  type MediaKind,
  type Result,
} from "@ashpaw/core";
import { stopEngine } from "../../shared/platform/engine";
import { fr } from "../../texts/fr";
import { readMode } from "../settings/mode.store";
import { readSettings } from "../settings/settings.store";
import { showToast } from "../toasts/toast.store";
import { changeMode, createJob, isOutdated } from "./job";
import { MAX_FILES } from "./limits";
import { runQueue } from "./queue-runner.service";
import {
  addJobs,
  readQueue,
  removeAllJobs,
  removeJob,
  restartOutdated,
  settleAnimations,
} from "./queue.store";
import { forget, forgetAll, forgetResults, saveSource } from "./results.service";

// ─── 2. État en mémoire ───
let lastId = 0;
/** Places prises par les fichiers en cours de lecture, qui ne sont pas encore dans la file. */
let reserved = 0;

// ─── 3. Actions ───
export async function addFiles(files: readonly File[]): Promise<void> {
  const { jobs, animations } = readQueue();
  const room = Math.max(0, MAX_FILES - jobs.length - animations.length - reserved);
  // Les fichiers en trop ne sont jamais lus : un gros dossier saturerait la mémoire.
  const accepted = files.slice(0, room);
  if (accepted.length < files.length) showToast(fr.compress.tooManyFiles(MAX_FILES));
  reserved += accepted.length;
  const inspected = await Promise.all(accepted.map(inspect));
  reserved -= accepted.length;

  const mode = readMode();
  const mustAsk = readSettings().animations === "ask";
  const added = inspected.map(({ file, kind, isAnimated }) => {
    lastId += 1;
    const id = String(lastId);
    saveSource(id, file);
    return {
      job: createJob({ id, name: file.name, size: file.size, kind }, mode),
      isHeld: isAnimated && mustAsk,
    };
  });
  addJobs(
    added.filter((item) => !item.isHeld).map(({ job }) => job),
    added.filter((item) => item.isHeld).map(({ job }) => job),
  );
  void runQueue();
}

/** Traite les GIF animés quand même, ou les retire. */
export function answerAnimations(isAccepted: boolean): void {
  const { animations } = readQueue();
  const mode = readMode();
  if (!isAccepted) for (const { id } of animations) forget(id);
  settleAnimations(isAccepted ? animations.map((job) => changeMode(job, mode)) : []);
  void runQueue();
}

export function removeFile(id: string): void {
  const job = readQueue().jobs.find((candidate) => candidate.id === id);
  if (job === undefined) return;
  forget(id);
  removeJob(id);
  if (job.status.kind === "running") stopEngine();
}

export function clearAll(): void {
  forgetAll();
  removeAllJobs();
  stopEngine();
}

/** Recompresse dans le mode choisi les fichiers terminés dans un autre. */
export function recompressAll(): void {
  const mode = readMode();
  for (const job of readQueue().jobs) if (isOutdated(job, mode)) forgetResults(job.id);
  restartOutdated(mode);
  void runQueue();
}

// ─── 4. Fonctions privées ───
type InspectedFile = {
  readonly file: File;
  readonly kind: Result<MediaKind, FileReject>;
  readonly isAnimated: boolean;
};

async function inspect(file: File): Promise<InspectedFile> {
  try {
    const kind = sniffKind(await readBytes(file.slice(0, SNIFF_LENGTH)));
    const isAnimated =
      kind.ok && kind.value === "gif" && countFrames(await readBytes(file), "gif") > 1;
    return { file, kind, isAnimated };
  } catch {
    // Un dossier déposé, ou un fichier supprimé entre-temps.
    return { file, kind: err({ kind: "unreadable" }), isAnimated: false };
  }
}

const readBytes = async (blob: Blob): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await blob.arrayBuffer());
