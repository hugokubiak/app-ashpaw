// Assemblage de classes CSS.
//
// Sections : 1. Imports (aucun ici) · 2. Constantes (aucune ici) · 4. Fonctions de lecture dérivée

// ─── 4. Fonctions de lecture dérivée ───
export const classNames = (...names: readonly (string | false | undefined)[]): string =>
  names.filter(Boolean).join(" ");
