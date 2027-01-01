// Fichiers déposés et fichiers produits, gardés en mémoire, et adresses de leurs aperçus. Ils ne
// s'affichent pas : ils restent hors du store.
//
// Sections : 1. Imports · 2. État en mémoire · 3. Actions · 4. Fonctions privées

// ─── 1. Imports ───
import { MODES, type Mode } from "@ashpaw/core";
import type { JobOutcome } from "./job";
import { clearResults, readQueue, setPreview, setTrial } from "./queue.store";

// ─── 2. État en mémoire ───
const sources = new Map<string, File>();
const results = new Map<string, Blob>();
const trialResults = new Map<string, Blob>();

const trialKey = (id: string, mode: Mode): string => `${id}/${mode}`;

// ─── 3. Actions ───
export const saveSource = (id: string, file: File): void => {
  sources.set(id, file);
};

/** `undefined` si le fichier a été retiré. */
export const readSource = (id: string): File | undefined => sources.get(id);

export const readResult = (id: string): Blob | undefined => results.get(id);

export const readTrial = (id: string, mode: Mode): Blob | undefined =>
  trialResults.get(trialKey(id, mode));

export function saveResult(id: string, blob: Blob): void {
  const file = sources.get(id);
  if (file === undefined) return;
  revokePreview(id);
  results.set(id, blob);
  setPreview(id, { before: URL.createObjectURL(file), after: URL.createObjectURL(blob) });
}

export function saveTrial(id: string, mode: Mode, outcome: JobOutcome, blob: Blob): void {
  trialResults.set(trialKey(id, mode), blob);
  setTrial(id, mode, outcome);
}

export function forget(id: string): void {
  sources.delete(id);
  forgetResults(id);
}

export function forgetAll(): void {
  for (const id of [...sources.keys()]) forget(id);
}

/** Le fichier déposé est gardé, pour être compressé de nouveau. */
export function forgetResults(id: string): void {
  revokePreview(id);
  results.delete(id);
  for (const mode of MODES) trialResults.delete(trialKey(id, mode));
  clearResults(id);
}

// ─── 4. Fonctions privées ───
function revokePreview(id: string): void {
  const preview = readQueue().previews[id];
  if (preview === undefined) return;
  URL.revokeObjectURL(preview.before);
  URL.revokeObjectURL(preview.after);
}
