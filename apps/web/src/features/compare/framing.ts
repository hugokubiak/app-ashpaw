// Zoom et déplacement dans la comparaison. Les positions sont des fractions du cadre, comptées
// depuis son centre : 0,5 est le bord droit ou le bas.
//
// Sections : 1. Imports (aucun ici) · 2. Constantes · 5. Fonctions de transformation

// ─── 2. Constantes ───
export type Point = { readonly x: number; readonly y: number };
export type Framing = Point & { readonly zoom: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const START: Framing = { zoom: 1, x: 0, y: 0 };

// ─── 5. Fonctions de transformation ───
const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Déplace l'image, sans jamais découvrir de vide. */
export function moveBy({ zoom, x, y }: Framing, delta: Point): Framing {
  const limit = (zoom - 1) / 2;
  return { zoom, x: clamp(x + delta.x, -limit, limit), y: clamp(y + delta.y, -limit, limit) };
}

/** Change le zoom en gardant sous le doigt ou la souris le même point de l'image. */
export function zoomTo(framing: Framing, zoom: number, around: Point = { x: 0, y: 0 }): Framing {
  const next = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  const ratio = next / framing.zoom;
  return moveBy(
    {
      zoom: next,
      x: around.x - (around.x - framing.x) * ratio,
      y: around.y - (around.y - framing.y) * ratio,
    },
    { x: 0, y: 0 },
  );
}

/** Position du curseur, de 0 à 100. */
export const clampSplit = (split: number): number => clamp(split, 0, 100);
