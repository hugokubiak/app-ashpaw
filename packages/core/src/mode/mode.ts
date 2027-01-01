// Les trois modes de compression.
//
// Sections : Types · Constantes

// ─── Types ───
export type Mode = "quality" | "balanced" | "performance";

// ─── Constantes ───
/** Du plus fidèle au plus léger, dans l'ordre d'affichage. */
export const MODES = ["quality", "balanced", "performance"] as const satisfies readonly Mode[];

export const DEFAULT_MODE: Mode = "balanced";
