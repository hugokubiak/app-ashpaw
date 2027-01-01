// File des fichiers déposés, traités un par un dans l'ordre de dépôt.
//
// Sections : 1. Imports · 2. État privé · 3. Hooks de lecture · 4. Actions · 5. Fonctions privées

// ─── 1. Imports ───
import { MAX_FILES } from "./limits";
import {
  MODES,
  SNIFF_LENGTH,
  countFrames,
  err,
  sniffKind,
  type CompressedImage,
  type FileReject,
  type MediaKind,
  type Mode,
  type Result,
} from "@ashpaw/core";
import {
  applyTrial,
  changeMode,
  createJob,
  finishJob,
  isOutdated,
  restartJob,
  type FileJob,
  type JobOutcome,
  type Trials,
} from "./job";
import { archiveName } from "./archive-name";
import { buildComparisonView, buildQueueView, type ComparisonView, type QueueView } from "./view";
import { LOCALE, fr } from "../../texts/fr";
import { buildArchive } from "../../shared/platform/archive";
import { EngineStoppedError, compressImage, stopEngine } from "../../shared/platform/engine";
import { readPreferences, rememberMode, resetPreferences } from "../settings/preferences.store";
import { changeSettings, readSettings, resetSettings } from "../settings/settings.store";
import { showToast } from "../toasts/toast.store";
import { create } from "zustand";

// ─── 2. État privé ───
type QueueState = {
  readonly mode: Mode;
  readonly jobs: readonly FileJob[];
  /** GIF animés, gardés à part tant que l'utilisateur n'a pas répondu. */
  readonly animations: readonly FileJob[];
  /** Adresses des images à comparer, par fichier. */
  readonly previews: Readonly<Record<string, Preview>>;
  /** Résultats dans les autres modes, par fichier. */
  readonly trials: Readonly<Record<string, Trials>>;
};

export type Preview = { readonly before: string; readonly after: string };

/** Le dernier mode choisi, sinon celui des réglages. */
function initialMode(): Mode {
  return readPreferences().mode ?? readSettings().mode;
}

const useQueueStore = create<QueueState>()(() => ({
  mode: initialMode(),
  jobs: [],
  animations: [],
  previews: {},
  trials: {},
}));

// Les fichiers et les résultats ne s'affichent pas : ils restent hors du store.
const sources = new Map<string, File>();
const results = new Map<string, Blob>();
const trialResults = new Map<string, Blob>();
/** Fichier ouvert dans la comparaison : ses autres modes sont essayés quand la file est vide. */
let comparedId: string | null = null;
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

export function useComparison(
  id: string,
): { readonly view: ComparisonView; readonly preview: Preview } | null {
  const { jobs, trials, previews } = useQueueStore();
  const view = buildComparisonView(jobs, id, trials[id] ?? {}, LOCALE);
  const preview = previews[id];
  return view === null || preview === undefined ? null : { view, preview };
}

// ─── 4. Actions ───
/** Essaie les deux autres modes sur ce fichier, une fois la file traitée. */
export function openComparison(id: string): void {
  comparedId = id;
  void runQueue();
}

export function closeComparison(): void {
  comparedId = null;
}

/** Garde pour ce seul fichier le résultat d'un autre mode, déjà calculé. */
export function chooseTrial(id: string, mode: Mode): void {
  const { jobs, trials } = useQueueStore.getState();
  const job = jobs.find((candidate) => candidate.id === id);
  const outcome = trials[id]?.[mode];
  const blob = trialResults.get(trialKey(id, mode));
  const previous = results.get(id);
  if (job?.status.kind !== "finished" || previous === undefined || blob === undefined) return;
  if (outcome === undefined || outcome === "failed") return;
  // Le résultat remplacé devient un essai : revenir en arrière est immédiat.
  setTrial(id, job.mode, job.status.outcome, previous);
  setResult(id, blob);
  updateJob(applyTrial(job, mode, outcome));
}

export async function addFiles(files: readonly File[]): Promise<void> {
  const inspected = await Promise.all(files.map(inspect));
  const { jobs, animations, mode } = useQueueStore.getState();
  const room = Math.max(0, MAX_FILES - jobs.length - animations.length);
  const accepted = inspected.slice(0, room);
  if (accepted.length < inspected.length) showToast(fr.compress.tooManyFiles(MAX_FILES));

  const mustAsk = readSettings().animations === "ask";
  const added = accepted.map(({ file, kind, isAnimated }) => {
    lastId += 1;
    const id = String(lastId);
    sources.set(id, file);
    return {
      job: createJob({ id, name: file.name, size: file.size, kind }, mode),
      isHeld: isAnimated && mustAsk,
    };
  });
  useQueueStore.setState((state) => ({
    jobs: [...state.jobs, ...added.filter((item) => !item.isHeld).map(({ job }) => job)],
    animations: [...state.animations, ...added.filter((item) => item.isHeld).map(({ job }) => job)],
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
  for (const id of [...sources.keys()]) forget(id);
  useQueueStore.setState({ jobs: [], animations: [] });
  stopEngine();
}

export function chooseMode(mode: Mode): void {
  rememberMode(mode);
  applyMode(mode);
}

/** Change le mode par défaut, et oublie le dernier choix pour que ce réglage se voie. */
export function setDefaultMode(mode: Mode): void {
  changeSettings({ mode });
  rememberMode(null);
  applyMode(mode);
}

/** Remet les réglages et les préférences par défaut. Les fichiers restent dans la file. */
export function resetAll(): void {
  resetSettings();
  resetPreferences();
  applyMode(initialMode());
}

function applyMode(mode: Mode): void {
  useQueueStore.setState((state) => ({
    mode,
    jobs: state.jobs.map((job) => changeMode(job, mode)),
  }));
}

/** Recompresse dans le mode choisi les fichiers terminés dans un autre. */
export function recompressAll(): void {
  const { jobs: before, mode: chosen } = useQueueStore.getState();
  for (const job of before) if (isOutdated(job, chosen)) forgetResults(job.id);
  useQueueStore.setState(({ jobs, mode }) => ({
    jobs: jobs.map((job) => {
      if (!isOutdated(job, mode)) return job;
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
  for (let task = nextTask(); task !== null; task = nextTask()) await task();
  isRunning = false;
}

/** Les fichiers en attente d'abord, puis les essais de la comparaison ouverte. */
function nextTask(): (() => Promise<void>) | null {
  const { jobs, trials } = useQueueStore.getState();
  const waiting = jobs.find(({ status }) => status.kind === "waiting");
  if (waiting !== undefined) return () => runJob(waiting);
  const compared = jobs.find(({ id }) => id === comparedId);
  if (compared?.status.kind !== "finished") return null;
  const tried = trials[compared.id] ?? {};
  const mode = MODES.find((other) => other !== compared.mode && tried[other] === undefined);
  return mode === undefined ? null : () => runTrial(compared, mode);
}

async function runTrial(job: FileJob, mode: Mode): Promise<void> {
  try {
    const finished = await compress(job, mode);
    if (finished === null) return;
    if (finished.result.ok && finished.job.status.kind === "finished") {
      setTrial(job.id, mode, finished.job.status.outcome, toBlob(job, finished.result.value));
    } else {
      setTrial(job.id, mode, "failed");
    }
  } catch (error) {
    if (!(error instanceof EngineStoppedError)) setTrial(job.id, mode, "failed");
  }
}

/** `null` si le fichier a été retiré pendant la lecture, ou pendant le travail. */
async function compress(job: FileJob, mode: Mode) {
  const file = sources.get(job.id);
  if (file === undefined) return null;
  const bytes = await readBytes(file);
  if (!sources.has(job.id)) return null;
  const { keepLighterOriginal } = readSettings();
  const result = await compressImage(bytes, mode, { keepLighterOriginal });
  return sources.has(job.id) ? { result, job: finishJob(job, result) } : null;
}

async function runJob(job: FileJob): Promise<void> {
  updateJob({ ...job, status: { kind: "running", progress: null } });
  try {
    const finished = await compress(job, job.mode);
    if (finished === null) return;
    if (finished.result.ok) setResult(job.id, toBlob(job, finished.result.value));
    updateJob(finished.job);
  } catch (error) {
    if (error instanceof EngineStoppedError) return;
    const kind = error instanceof DOMException ? "unreadable" : "crashed";
    updateJob(finishJob(job, err({ kind })));
  }
}

const toBlob = (job: FileJob, { kept, bytes }: CompressedImage): Blob =>
  new Blob([bytes], {
    type: kept === "result" ? `image/${job.output}` : (sources.get(job.id)?.type ?? ""),
  });

const trialKey = (id: string, mode: Mode): string => `${id}/${mode}`;

function setResult(id: string, blob: Blob): void {
  const file = sources.get(id);
  if (file === undefined) return;
  revokePreview(id);
  results.set(id, blob);
  const preview = { before: URL.createObjectURL(file), after: URL.createObjectURL(blob) };
  useQueueStore.setState(({ previews }) => ({ previews: { ...previews, [id]: preview } }));
}

function setTrial(id: string, mode: Mode, outcome: JobOutcome | "failed", blob?: Blob): void {
  if (blob !== undefined) trialResults.set(trialKey(id, mode), blob);
  useQueueStore.setState(({ trials }) => ({
    trials: { ...trials, [id]: { ...trials[id], [mode]: outcome } },
  }));
}

function revokePreview(id: string): void {
  const preview = useQueueStore.getState().previews[id];
  if (preview === undefined) return;
  URL.revokeObjectURL(preview.before);
  URL.revokeObjectURL(preview.after);
}

/** Sans effet si le fichier a été retiré. */
function updateJob(job: FileJob): void {
  useQueueStore.setState((state) => ({
    jobs: state.jobs.map((other) => (other.id === job.id ? job : other)),
  }));
}

function forget(id: string): void {
  sources.delete(id);
  forgetResults(id);
}

function forgetResults(id: string): void {
  revokePreview(id);
  results.delete(id);
  for (const mode of MODES) trialResults.delete(trialKey(id, mode));
  useQueueStore.setState(({ previews, trials }) => ({
    previews: Object.fromEntries(Object.entries(previews).filter(([key]) => key !== id)),
    trials: Object.fromEntries(Object.entries(trials).filter(([key]) => key !== id)),
  }));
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
