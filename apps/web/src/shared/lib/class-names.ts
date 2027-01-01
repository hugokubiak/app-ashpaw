// Assemblage de classes CSS.
//
// Sections : Fonctions exportées

// ─── Fonctions exportées ───
export const classNames = (...names: readonly (string | false | undefined)[]): string =>
  names.filter(Boolean).join(" ");
