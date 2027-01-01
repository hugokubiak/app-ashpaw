// Téléchargement d'un résultat, ou d'une archive de tous.
//
// Sections : 1. Imports · 2. Actions · 3. Fonctions privées

// ─── 1. Imports ───
import { buildArchive } from "../../shared/platform/archive";
import { LOCALE, fr } from "../../texts/fr";
import { showToast } from "../toasts/toast.store";
import { archiveName } from "./archive-name";
import { readQueue } from "./queue.store";
import { readResult } from "./results.service";
import { buildQueueView, type FileView } from "./view";

// ─── 2. Actions ───
export function downloadFile(id: string): void {
  const file = readFiles().find((candidate) => candidate.id === id);
  const blob = readResult(id);
  if (blob !== undefined && file?.result) save(blob, file.result.name);
}

/** Une archive de tous les résultats disponibles. */
export async function downloadAll(): Promise<void> {
  const entries = readFiles().flatMap(({ id, result }) => {
    const blob = readResult(id);
    return result === null || blob === undefined ? [] : [{ name: result.name, blob }];
  });
  if (entries.length === 0) return;
  try {
    save(await buildArchive(entries), archiveName(new Date()));
  } catch {
    showToast(fr.compress.archiveFailed);
  }
}

// ─── 3. Fonctions privées ───
const readFiles = (): readonly FileView[] => buildQueueView(readQueue().jobs, LOCALE).files;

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
