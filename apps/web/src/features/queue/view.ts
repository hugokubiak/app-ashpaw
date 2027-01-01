// Vues prêtes à afficher, calculées à partir des faits d'un fichier.
//
// Sections : 1. Imports · 2. Types sûrs · 3. Constantes · 4. Fonctions exportées
// · 5. Fonctions privées

// ─── 1. Imports ───
import {
  MODES,
  dedupeNames,
  formatBytes,
  formatDimensions,
  formatGain,
  outputName,
  type FileReject,
  type MediaKind,
  type MetadataKind,
  type Mode,
} from "@ashpaw/core";
import type { FileJob, JobOutcome, JobStatus, Trials } from "./job";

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

// ─── 3. Constantes ───
const ARROW = " → ";
const MAX_TOWERS = 5;
/** Un fichier minuscule reste visible à côté d'un énorme. */
const MIN_TOWER = 0.02;
/** Ces refus viennent du format, pas du fichier : réessayer ne servirait à rien. */
const UNSUPPORTED: readonly FileReject["kind"][] = [
  "refused-format",
  "unknown-format",
  "no-decoder",
  "no-encoder",
];

// ─── 4. Fonctions exportées ───
export function buildQueueView(jobs: readonly FileJob[], locale: string): QueueView {
  const names = dedupeNames(jobs.map(resultName));
  const files = jobs.map((job, index) => buildFileView(job, locale, names[index]));
  const results = jobs.flatMap((job) =>
    job.status.kind === "finished" ? [{ before: job.size, after: job.status.outcome.size }] : [],
  );
  const before = results.reduce((sum, result) => sum + result.before, 0);
  const after = results.reduce((sum, result) => sum + result.after, 0);
  return {
    files,
    doneCount: files.filter(({ status }) => status === "done").length,
    totalCount: files.length,
    total:
      results.length === 0
        ? null
        : {
            ...buildWeightView(before, after, locale),
            saved: formatBytes(Math.max(0, before - after), locale),
          },
    towers: buildTowers(jobs),
  };
}

export function buildFileView(
  job: FileJob,
  locale: string,
  downloadName: string = resultName(job),
): FileView {
  const { id, name, mode, size, status } = job;
  const before = formatBytes(size, locale);
  const outcome = status.kind === "finished" ? status.outcome : null;
  const isReplaced = outcome?.kept === "result";
  return {
    id,
    name,
    mode,
    status: viewStatus(status),
    conversion: buildConversion(job),
    weight: isReplaced ? `${before}${ARROW}${formatBytes(outcome.size, locale)}` : before,
    result: outcome === null ? null : buildResultView(size, outcome, downloadName, locale),
    progress: status.kind === "running" ? status.progress : null,
    error: status.kind === "failed" ? status.error : null,
  };
}

/** Comparaison d'un fichier terminé. `null` si ce fichier n'a pas de résultat. */
export function buildComparisonView(
  jobs: readonly FileJob[],
  id: string,
  trials: Trials,
  locale: string,
): ComparisonView | null {
  const finished = buildQueueView(jobs, locale).files.filter(({ result }) => result !== null);
  const index = finished.findIndex((file) => file.id === id);
  const file = finished[index];
  const job = jobs.find((candidate) => candidate.id === id);
  if (job === undefined || !file?.result) return null;
  return {
    file,
    result: file.result,
    choices: MODES.map((mode) => buildModeChoice(job, mode, trials, locale)),
    position: index + 1,
    count: finished.length,
    previousId: finished[index - 1]?.id ?? null,
    nextId: finished[index + 1]?.id ?? null,
  };
}

// ─── 5. Fonctions privées ───
function buildModeChoice(
  { mode: current, size, status }: FileJob,
  mode: Mode,
  trials: Trials,
  locale: string,
): ModeChoiceView {
  const isCurrent = mode === current && status.kind === "finished";
  const outcome = isCurrent ? status.outcome : trials[mode];
  if (outcome === undefined) return { mode, status: "pending", weight: null, gain: null };
  if (outcome === "failed") return { mode, status: "failed", weight: null, gain: null };
  return {
    mode,
    status: isCurrent ? "current" : "ready",
    weight: formatBytes(outcome.size, locale),
    gain: formatGain(size, outcome.size, locale),
  };
}

function buildTowers(jobs: readonly FileJob[]): readonly TowerView[] {
  const shown = jobs.filter(({ status }) => status.kind !== "failed");
  const heaviest = new Set(shown.toSorted((a, b) => b.size - a.size).slice(0, MAX_TOWERS));
  const tallest = Math.max(1, ...shown.map(({ size }) => size));
  const height = (size: number): number => Math.max(MIN_TOWER, Math.min(1, size / tallest));
  return shown
    .filter((job) => heaviest.has(job))
    .map(({ id, name, size, status }) => ({
      id,
      name,
      before: height(size),
      after: status.kind === "finished" ? height(status.outcome.size) : null,
    }));
}

function viewStatus(status: JobStatus): ViewStatus {
  switch (status.kind) {
    case "waiting":
    case "running":
      return status.kind;
    case "finished":
      return status.outcome.kept === "original" ? "kept-original" : "done";
    case "failed":
      return UNSUPPORTED.includes(status.error.kind) ? "unsupported" : "failed";
  }
}

/** Un original conservé garde son nom et son format. */
const resultName = ({ name, output, status }: FileJob): string =>
  status.kind === "finished" && status.outcome.kept === "original"
    ? name
    : outputName(name, output);

function buildConversion({ name, format, output, status }: FileJob): string {
  const source = format === null ? extensionLabel(name) : formatLabel(format);
  const isUnchanged =
    status.kind === "failed" ||
    (status.kind === "finished" && status.outcome.kept === "original") ||
    format === output;
  return isUnchanged ? source : `${source}${ARROW}${output.toUpperCase()}`;
}

const formatLabel = (format: MediaKind): string =>
  format === "jpeg" ? "JPG" : format.toUpperCase();

/** Format inconnu : l'extension du nom est le seul indice à montrer. */
const extensionLabel = (name: string): string =>
  (/[^.]\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? "?").toUpperCase();

const buildResultView = (
  size: number,
  outcome: JobOutcome,
  name: string,
  locale: string,
): FileResultView => ({
  name,
  weight: buildWeightView(size, outcome.size, locale),
  dimensionsBefore: formatDimensions(outcome.before),
  dimensionsAfter: formatDimensions(outcome.after),
  removedMetadata: outcome.removedMetadata,
});

const buildWeightView = (before: number, after: number, locale: string): WeightView => ({
  before: formatBytes(before, locale),
  after: formatBytes(after, locale),
  gain: formatGain(before, after, locale),
  ratio: before === 0 ? 1 : Math.min(1, after / before),
});
