// Apparence de l'état d'un fichier.
//
// Sections : Imports · Constantes · Fonctions exportées

// ─── Imports ───
import type { StatusTone } from "../../shared/ui/status-dot";
import type { ViewStatus } from "../queue/view";

// ─── Constantes ───
const TONES: Readonly<Record<ViewStatus, StatusTone>> = {
  waiting: "neutral",
  running: "neutral",
  done: "success",
  "kept-original": "warning",
  failed: "danger",
  unsupported: "danger",
};

// ─── Fonctions exportées ───
export const statusTone = (status: ViewStatus): StatusTone => TONES[status];
