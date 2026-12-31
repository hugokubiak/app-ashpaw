// Vues prêtes à afficher, calculées à partir des faits.
//
// Sections : 1. Imports · 2. Constantes locales · 3. Préparation (aucune ici)
// · 4. Fonctions exportées · 5. Fonctions privées

// ─── 1. Imports ───
import type { FileJob, JobOutcome, JobStatus } from "../entity/job.js";
import type { MediaKind } from "../entity/media.js";
import type { FileReject } from "../entity/reject.js";
import type {
  FileResultView,
  FileView,
  QueueView,
  TowerView,
  ViewStatus,
  WeightView,
} from "../entity/view.js";
import { dedupeNames, outputName } from "./filename.js";
import { formatBytes, formatDimensions, formatGain } from "./format.js";

// ─── 2. Constantes locales ───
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

// ─── 5. Fonctions privées ───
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
