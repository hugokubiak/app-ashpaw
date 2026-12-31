// Apparence de l'état d'un fichier.
//
// Sections : 1. Imports · 2. Constantes · 4. Fonctions de lecture dérivée

// ─── 1. Imports ───
import type { ViewStatus } from "@ashpaw/core";

// ─── 2. Constantes ───
export type StatusTone = "neutral" | "success" | "warning" | "danger";

const TONES: Readonly<Record<ViewStatus, StatusTone>> = {
  waiting: "neutral",
  running: "neutral",
  done: "success",
  "kept-original": "warning",
  failed: "danger",
  unsupported: "danger",
};

// ─── 4. Fonctions de lecture dérivée ───
export const statusTone = (status: ViewStatus): StatusTone => TONES[status];
