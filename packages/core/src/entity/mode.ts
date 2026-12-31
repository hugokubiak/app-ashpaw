// Les trois modes de compression.
//
// Sections : 1. Imports (aucun ici) · 2. Types sûrs · 3. Constantes du domaine

// ─── 2. Types sûrs ───
export type Mode = "quality" | "balanced" | "performance";

// ─── 3. Constantes du domaine ───
/** Du plus fidèle au plus léger, dans l'ordre d'affichage. */
export const MODES = ["quality", "balanced", "performance"] as const satisfies readonly Mode[];

export const DEFAULT_MODE: Mode = "balanced";
