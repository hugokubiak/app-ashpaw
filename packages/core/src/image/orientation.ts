// Remise à l'endroit d'une image d'après son orientation EXIF.
//
// Sections : 1. Imports · 2. Constantes locales (aucune ici) · 3. Préparation (aucune ici) · 4. Fonctions exportées
// · 5. Fonctions privées

// ─── 1. Imports ───
import type { Orientation } from "./exif.js";
import type { Size } from "./resize.js";

// ─── 4. Fonctions exportées ───
export type Pixels = Size & { readonly data: Uint8ClampedArray<ArrayBuffer> };

/** Remet des pixels RVBA à l'endroit. */
export function applyOrientation(image: Pixels, orientation: Orientation): Pixels {
  if (orientation === 1) return image;
  const { width, height } = image;
  // À partir de 5, l'image est couchée : largeur et hauteur s'échangent.
  const isLying = orientation >= 5;
  const target = isLying ? { width: height, height: width } : { width, height };
  const source = new Uint32Array(image.data.buffer, image.data.byteOffset, width * height);
  const output = new Uint32Array(width * height);
  for (let y = 0; y < target.height; y += 1) {
    for (let x = 0; x < target.width; x += 1) {
      const [sourceX, sourceY] = locate(x, y, width, height, orientation);
      output[y * target.width + x] = source[sourceY * width + sourceX] ?? 0;
    }
  }
  return { ...target, data: new Uint8ClampedArray(output.buffer) };
}

// ─── 5. Fonctions privées ───
/** Position, dans l'image d'origine, du pixel affiché en (x, y). */
function locate(
  x: number,
  y: number,
  width: number,
  height: number,
  orientation: Orientation,
): readonly [number, number] {
  const [right, bottom] = [width - 1, height - 1];
  switch (orientation) {
    case 1:
      return [x, y];
    case 2:
      return [right - x, y];
    case 3:
      return [right - x, bottom - y];
    case 4:
      return [x, bottom - y];
    case 5:
      return [y, x];
    case 6:
      return [y, bottom - x];
    case 7:
      return [right - y, bottom - x];
    case 8:
      return [right - y, x];
  }
}
