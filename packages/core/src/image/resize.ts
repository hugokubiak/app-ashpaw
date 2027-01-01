// Calcul des dimensions de sortie. Jamais d'agrandissement, ratio conservé.
//
// Sections : 1. Imports (aucun ici) · 2. Constantes locales (aucune ici) · 3. Préparation
// (aucune ici) · 4. Fonctions exportées

// ─── 4. Fonctions exportées ───
export type Size = { readonly width: number; readonly height: number };

/** Réduit une taille pour que son plus grand côté ne dépasse pas `maxSide`. */
export function fitWithin({ width, height }: Size, maxSide: number): Size {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
