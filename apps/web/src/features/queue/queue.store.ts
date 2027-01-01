// Ce que les écrans affichent de la file : les fichiers, les GIF en attente d'une réponse, les
// aperçus et les essais. Le travail et les fichiers produits sont dans les .service.ts.
//
// Sections : 1. Imports · 2. État privé · 3. Hooks de lecture · 4. Actions

// ─── 1. Imports ───
import type { Mode } from "@ashpaw/core";
import { create } from "zustand";
import { LOCALE } from "../../texts/fr";
import { followMode, useMode } from "../settings/mode.store";
import { changeMode, isOutdated, restartJob, type FileJob, type Trials } from "./job";
import { buildComparisonView, buildQueueView, type ComparisonView, type QueueView } from "./view";

// ─── 2. État privé ───
type QueueState = {
  readonly jobs: readonly FileJob[];
  /** GIF animés, gardés à part tant que l'utilisateur n'a pas répondu. */
  readonly animations: readonly FileJob[];
  /** Adresses des images à comparer, par fichier. */
  readonly previews: Readonly<Record<string, Preview>>;
  /** Résultats dans les autres modes, par fichier. */
  readonly trials: Readonly<Record<string, Trials>>;
};

export type Preview = { readonly before: string; readonly after: string };

const NO_TRIALS: Trials = {};

const useQueueStore = create<QueueState>()(() => ({
  jobs: [],
  animations: [],
  previews: {},
  trials: {},
}));

followMode((mode) => {
  useQueueStore.setState(({ jobs }) => ({ jobs: jobs.map((job) => changeMode(job, mode)) }));
});

// ─── 3. Hooks de lecture ───
export function useQueueView(): QueueView {
  const jobs = useQueueStore((state) => state.jobs);
  return buildQueueView(jobs, LOCALE);
}

/** Nombre de fichiers terminés dans un autre mode que celui choisi. */
export function useOutdatedCount(): number {
  const mode = useMode();
  return useQueueStore(({ jobs }) => jobs.filter((job) => isOutdated(job, mode)).length);
}

/** Noms des GIF animés qui attendent une réponse. */
export function useAnimationNames(): readonly string[] {
  const animations = useQueueStore((state) => state.animations);
  return animations.map(({ name }) => name);
}

export function useComparison(
  id: string,
): { readonly view: ComparisonView; readonly preview: Preview } | null {
  const jobs = useQueueStore((state) => state.jobs);
  const trials = useQueueStore((state) => state.trials[id]) ?? NO_TRIALS;
  const preview = useQueueStore((state) => state.previews[id]);
  const view = buildComparisonView(jobs, id, trials, LOCALE);
  return view === null || preview === undefined ? null : { view, preview };
}

/** Lecture hors d'un composant, pour les services. */
export const readQueue = (): QueueState => useQueueStore.getState();

// ─── 4. Actions ───
export function addJobs(jobs: readonly FileJob[], animations: readonly FileJob[]): void {
  useQueueStore.setState((state) => ({
    jobs: [...state.jobs, ...jobs],
    animations: [...state.animations, ...animations],
  }));
}

/** Ajoute à la file les GIF animés acceptés, et oublie les autres. */
export function settleAnimations(accepted: readonly FileJob[]): void {
  useQueueStore.setState(({ jobs }) => ({ jobs: [...jobs, ...accepted], animations: [] }));
}

/** Sans effet si le fichier a été retiré. */
export function updateJob(job: FileJob): void {
  useQueueStore.setState(({ jobs }) => ({
    jobs: jobs.map((other) => (other.id === job.id ? job : other)),
  }));
}

export function restartOutdated(mode: Mode): void {
  useQueueStore.setState(({ jobs }) => ({
    jobs: jobs.map((job) => (isOutdated(job, mode) ? restartJob(job, mode) : job)),
  }));
}

export function removeJob(id: string): void {
  useQueueStore.setState(({ jobs }) => ({ jobs: jobs.filter((job) => job.id !== id) }));
}

export function removeAllJobs(): void {
  useQueueStore.setState({ jobs: [], animations: [] });
}

export function setPreview(id: string, preview: Preview): void {
  useQueueStore.setState(({ previews }) => ({ previews: { ...previews, [id]: preview } }));
}

export function setTrial(id: string, mode: Mode, trial: Trials[Mode]): void {
  useQueueStore.setState(({ trials }) => ({
    trials: { ...trials, [id]: { ...trials[id], [mode]: trial } },
  }));
}

/** Oublie l'aperçu et les essais d'un fichier. */
export function clearResults(id: string): void {
  useQueueStore.setState(({ previews, trials }) => ({
    previews: Object.fromEntries(Object.entries(previews).filter(([key]) => key !== id)),
    trials: Object.fromEntries(Object.entries(trials).filter(([key]) => key !== id)),
  }));
}
