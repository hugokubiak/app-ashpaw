// Orientation EXIF d'un PNG ou d'un WebP, que les navigateurs ignorent. Celle d'un JPEG est
// appliquée par son décodeur.
//
// Sections : 1. Imports · 2. Constantes locales · 3. Préparation · 4. Fonctions exportées
// · 5. Fonctions privées

// ─── 1. Imports ───
import type { ImageKind } from "../entity/media.js";
import { listPngChunks } from "./image-header.js";
import type { Size } from "./resize.js";

// ─── 2. Constantes locales ───
const ORIENTATION_TAG = 0x0112;
const LITTLE_ENDIAN = 0x4949;

/** De 1 (droite) à 8, selon la norme EXIF. */
export type Orientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

// ─── 3. Préparation ───
/** 1 si l'orientation est absente ou illisible. */
export function readOrientation(bytes: Uint8Array, format: ImageKind): Orientation {
  try {
    const exif = findExif(bytes, format);
    return exif === null ? 1 : parseOrientation(exif);
  } catch {
    // Lecture après la fin du bloc.
    return 1;
  }
}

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

function findExif(bytes: Uint8Array, format: ImageKind): Uint8Array | null {
  if (format === "png") {
    const chunk = listPngChunks(bytes).find(({ type }) => type === "eXIf");
    return chunk === undefined ? null : bytes.subarray(chunk.start, chunk.end);
  }
  if (format !== "webp") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Blocs RIFF : nom, taille en petit-boutiste, contenu aligné sur deux octets.
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (String.fromCharCode(...bytes.subarray(offset, start - 4)) === "EXIF") {
      // Certains logiciels gardent l'en-tête "Exif\0\0" du JPEG.
      const hasHeader = view.getUint32(start) === 0x45786966;
      return bytes.subarray(start + (hasHeader ? 6 : 0), start + size);
    }
    offset = start + size + (size % 2);
  }
  return null;
}

/** Cherche l'orientation dans le premier répertoire d'un bloc TIFF. */
function parseOrientation(exif: Uint8Array): Orientation {
  const view = new DataView(exif.buffer, exif.byteOffset, exif.byteLength);
  const isLittle = view.getUint16(0) === LITTLE_ENDIAN;
  const directory = view.getUint32(4, isLittle);
  const count = view.getUint16(directory, isLittle);
  for (let entry = 0; entry < count; entry += 1) {
    const offset = directory + 2 + entry * 12;
    if (view.getUint16(offset, isLittle) !== ORIENTATION_TAG) continue;
    const value = view.getUint16(offset + 8, isLittle);
    return isOrientation(value) ? value : 1;
  }
  return 1;
}

const isOrientation = (value: number): value is Orientation => value >= 1 && value <= 8;
