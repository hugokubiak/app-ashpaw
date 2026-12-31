// File des fichiers déposés, traités un par un dans l'ordre de dépôt.
//
// Sections : 1. Imports · 2. État privé · 3. Hooks de lecture · 4. Actions · 5. Fonctions privées

// ─── 1. Imports ───
import {
  DEFAULT_MODE,
  MAX_FILES,
  SNIFF_LENGTH,
  archiveName,
  buildQueueView,
  changeMode,
  countFrames,
  createJob,
  err,
  finishJob,
  isOutdated,
  restartJob,
  sniffKind,
  type FileJob,
  type FileReject,
  type MediaKind,
  type Mode,
  type QueueView,
  type Result,
} from "@ashpaw/core";
import { create } from "zustand";
import { LOCALE, fr } from "../../texts/fr";
import { buildArchive } from "../../utils/archive.utils";
import { EngineStoppedError, compressImage, stopEngine } from "../api/engine";
import { showToast } from "./toast.service";

// ─── 2. État privé ───
type QueueState = {
  readonly mode: Mode;
  readonly jobs: readonly FileJob[];
  /** GIF animés, gardés à part tant que l'utilisateur n'a pas répondu. */
  readonly animations: readonly FileJob[];
};

const useQueueStore = create<QueueState>()(() => ({
  mode: DEFAULT_MODE,
  jobs: [],
  animations: [],
}));

// Les fichiers et les résultats ne s'affichent pas : ils restent hors du store.
const sources = new Map<string, File>();
const results = new Map<string, Blob>();
let lastId = 0;
let isRunning = false;

// ─── 3. Hooks de lecture ───
export function useQueueView(): QueueView {
  const jobs = useQueueStore((state) => state.jobs);
  return buildQueueView(jobs, LOCALE);
}

export const useMode = (): Mode => useQueueStore((state) => state.mode);

/** Nombre de fichiers terminés dans un autre mode que celui choisi. */
export function useOutdatedCount(): number {
  const { jobs, mode } = useQueueStore();
  return jobs.filter((job) => isOutdated(job, mode)).length;
}

/** Noms des GIF animés qui attendent une réponse. */
export function useAnimationNames(): readonly string[] {
  const animations = useQueueStore((state) => state.animations);
  return animations.map(({ name }) => name);
}

// ─── 4. Actions ───
export async function addFiles(files: readonly File[]): Promise<void> {
  const inspected = await Promise.all(files.map(inspect));
  const { jobs, animations, mode } = useQueueStore.getState();
  const room = Math.max(0, MAX_FILES - jobs.length - animations.length);
  const accepted = inspected.slice(0, room);
  if (accepted.length < inspected.length) showToast(fr.compress.tooManyFiles(MAX_FILES));

  const added = accepted.map(({ file, kind, isAnimated }) => {
    lastId += 1;
    const id = String(lastId);
    sources.set(id, file);
    return { job: createJob({ id, name: file.name, size: file.size, kind }, mode), isAnimated };
  });
  useQueueStore.setState((state) => ({
    jobs: [...state.jobs, ...added.filter((item) => !item.isAnimated).map(({ job }) => job)],
    animations: [
      ...state.animations,
      ...added.filter((item) => item.isAnimated).map(({ job }) => job),
    ],
  }));
  void runQueue();
}

/** Traite les GIF animés quand même, ou les retire. */
export function answerAnimations(isAccepted: boolean): void {
  const { animations, mode } = useQueueStore.getState();
  if (!isAccepted) for (const { id } of animations) forget(id);
  useQueueStore.setState((state) => ({
    jobs: isAccepted
      ? [...state.jobs, ...animations.map((job) => changeMode(job, mode))]
      : state.jobs,
    animations: [],
  }));
  void runQueue();
}

export function removeFile(id: string): void {
  const job = useQueueStore.getState().jobs.find((candidate) => candidate.id === id);
  if (job === undefined) return;
  forget(id);
  useQueueStore.setState((state) => ({ jobs: state.jobs.filter((other) => other.id !== id) }));
  if (job.status.kind === "running") stopEngine();
}

export function clearAll(): void {
  sources.clear();
  results.clear();
  useQueueStore.setState({ jobs: [], animations: [] });
  stopEngine();
}

export function chooseMode(mode: Mode): void {
  useQueueStore.setState((state) => ({
    mode,
    jobs: state.jobs.map((job) => changeMode(job, mode)),
  }));
}

/** Recompresse dans le mode choisi les fichiers terminés dans un autre. */
export function recompressAll(): void {
  useQueueStore.setState(({ jobs, mode }) => ({
    jobs: jobs.map((job) => {
      if (!isOutdated(job, mode)) return job;
      results.delete(job.id);
      return restartJob(job, mode);
    }),
  }));
  void runQueue();
}

export function downloadFile(id: string): void {
  const file = buildQueueView(useQueueStore.getState().jobs, LOCALE).files.find(
    (candidate) => candidate.id === id,
  );
  const blob = results.get(id);
  if (blob !== undefined && file?.result) save(blob, file.result.name);
}

/** Une archive de tous les résultats disponibles. */
export async function downloadAll(): Promise<void> {
  const { files } = buildQueueView(useQueueStore.getState().jobs, LOCALE);
  const entries = files.flatMap(({ id, result }) => {
    const blob = results.get(id);
    return result === null || blob === undefined ? [] : [{ name: result.name, blob }];
  });
  if (entries.length === 0) return;
  try {
    save(await buildArchive(entries), archiveName(new Date()));
  } catch {
    showToast(fr.compress.archiveFailed);
  }
}

// ─── 5. Fonctions privées ───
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

async function runQueue(): Promise<void> {
  if (isRunning) return;
  isRunning = true;
  for (let job = nextJob(); job !== undefined; job = nextJob()) await runJob(job);
  isRunning = false;
}

const nextJob = (): FileJob | undefined =>
  useQueueStore.getState().jobs.find(({ status }) => status.kind === "waiting");

async function runJob(job: FileJob): Promise<void> {
  const file = sources.get(job.id);
  if (file === undefined) return;
  updateJob({ ...job, status: { kind: "running", progress: null } });
  try {
    const bytes = await readBytes(file);
    // Le fichier a pu être retiré pendant la lecture, ou pendant le travail.
    if (!sources.has(job.id)) return;
    const result = await compressImage(bytes, job.mode);
    if (!sources.has(job.id)) return;
    if (result.ok) {
      const type = result.value.kept === "result" ? `image/${job.output}` : file.type;
      results.set(job.id, new Blob([result.value.bytes], { type }));
    }
    updateJob(finishJob(job, result));
  } catch (error) {
    if (error instanceof EngineStoppedError) return;
    const kind = error instanceof DOMException ? "unreadable" : "crashed";
    updateJob(finishJob(job, err({ kind })));
  }
}

/** Sans effet si le fichier a été retiré. */
function updateJob(job: FileJob): void {
  useQueueStore.setState((state) => ({
    jobs: state.jobs.map((other) => (other.id === job.id ? job : other)),
  }));
}

function forget(id: string): void {
  sources.delete(id);
  results.delete(id);
}

const readBytes = async (blob: Blob): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await blob.arrayBuffer());

function save(blob: Blob, name: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // Le navigateur lit l'adresse après le clic : la libérer aussitôt annulerait l'enregistrement.
  setTimeout(() => {
    URL.revokeObjectURL(link.href);
  }, 60_000);
}
