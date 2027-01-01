// Apparence de l'état d'un fichier.

import type { StatusTone } from "../../shared/ui/status-dot";
import type { ViewStatus } from "../queue/view";

const TONES: Readonly<Record<ViewStatus, StatusTone>> = {
  waiting: "neutral",
  running: "neutral",
  done: "success",
  "kept-original": "warning",
  failed: "danger",
  unsupported: "danger",
};

export const statusTone = (status: ViewStatus): StatusTone => TONES[status];
