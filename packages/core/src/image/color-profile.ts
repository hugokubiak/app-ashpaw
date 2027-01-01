// Conversion en sRGB d'après le profil ICC d'une image.
//
// Sert au navigateur, où chacun convertit à sa façon, ou pas du tout (Firefox dans un canvas).
// Seuls les profils RVB à matrice sont lus, ceux des téléphones et des écrans.
//
// Sections : 1. Imports · 2. Constantes locales · 3. Préparation · 4. Fonctions exportées
// · 5. Fonctions privées

// ─── 1. Imports ───
import type { ImageKind } from "../entity/media.js";
import { listJpegSegments, listPngChunks } from "./image-header.js";

// ─── 2. Constantes locales ───
type Vector = readonly [number, number, number];
type Matrix = readonly [Vector, Vector, Vector];

export type ColorProfile = {
  /** Valeur linéaire de chaque niveau, de 0 à 255, pour le rouge, le vert et le bleu. */
  readonly curves: readonly [Float32Array, Float32Array, Float32Array];
  /** Du RVB linéaire de l'image au RVB linéaire sRGB. */
  readonly matrix: Matrix;
};

const JPEG_ICC_HEADER = "ICC_PROFILE\0";
/** Colonnes X, Y, Z du rouge, du vert et du bleu sRGB, dans l'espace D50 des profils ICC. */
const SRGB_TO_XYZ: Matrix = [
  [0.4360747, 0.3850649, 0.1430804],
  [0.2225045, 0.7168786, 0.0606169],
  [0.0139322, 0.0971045, 0.7141733],
];
const ENCODE_STEPS = 16_384;

// ─── 3. Préparation ───
/** Profil ICC tel qu'il est rangé dans le fichier. Celui d'un PNG est compressé. */
export type EmbeddedIcc = {
  readonly data: Uint8Array<ArrayBuffer>;
  readonly isDeflated: boolean;
};

/** Profil ICC d'un JPEG, d'un PNG ou d'un WebP, `null` s'il n'y en a pas. */
export function findIcc(bytes: Uint8Array<ArrayBuffer>, format: ImageKind): EmbeddedIcc | null {
  switch (format) {
    case "jpeg":
      return findJpegIcc(bytes);
    case "png":
      return findPngIcc(bytes);
    case "webp":
      return findWebpIcc(bytes);
    default:
      return null;
  }
}

/** `null` si le profil est abîmé, ou d'un type non pris en charge. */
export function parseColorProfile(icc: Uint8Array): ColorProfile | null {
  try {
    return parseIcc(icc);
  } catch {
    // Lecture après la fin du profil.
    return null;
  }
}

// ─── 4. Fonctions exportées ───
/** Convertit des pixels RVBA en sRGB, sur place. La transparence ne change pas. */
export function convertToSrgb(pixels: Uint8ClampedArray, { curves, matrix }: ColorProfile): void {
  const encode = buildEncodeTable();
  const [[rr, rg, rb], [gr, gg, gb], [br, bg, bb]] = matrix;
  const [redCurve, greenCurve, blueCurve] = curves;
  const toLevel = (linear: number): number =>
    encode[Math.min(ENCODE_STEPS, Math.max(0, Math.round(linear * ENCODE_STEPS)))] ?? 0;

  for (let i = 0; i < pixels.length; i += 4) {
    const red = redCurve[pixels[i] ?? 0] ?? 0;
    const green = greenCurve[pixels[i + 1] ?? 0] ?? 0;
    const blue = blueCurve[pixels[i + 2] ?? 0] ?? 0;
    pixels[i] = toLevel(rr * red + rg * green + rb * blue);
    pixels[i + 1] = toLevel(gr * red + gg * green + gb * blue);
    pixels[i + 2] = toLevel(br * red + bg * green + bb * blue);
  }
}

// ─── 5. Fonctions privées ───
function findJpegIcc(bytes: Uint8Array): EmbeddedIcc | null {
  // Un profil peut être coupé en plusieurs segments numérotés.
  const parts = listJpegSegments(bytes)
    .filter(({ marker, start }) => marker === 0xe2 && ascii(bytes, start, 12) === JPEG_ICC_HEADER)
    .map(({ start, end }) => ({
      order: bytes[start + 12] ?? 0,
      data: bytes.subarray(start + 14, end),
    }))
    .sort((a, b) => a.order - b.order);
  if (parts.length === 0) return null;
  const data = new Uint8Array(parts.reduce((sum, part) => sum + part.data.length, 0));
  let offset = 0;
  for (const part of parts) {
    data.set(part.data, offset);
    offset += part.data.length;
  }
  return { data, isDeflated: false };
}

function findPngIcc(bytes: Uint8Array<ArrayBuffer>): EmbeddedIcc | null {
  const chunk = listPngChunks(bytes).find(({ type }) => type === "iCCP");
  if (chunk === undefined) return null;
  // Nom du profil, un zéro, la méthode de compression, puis les données.
  const nameEnd = bytes.indexOf(0, chunk.start);
  return { data: bytes.subarray(nameEnd + 2, chunk.end), isDeflated: true };
}

function findWebpIcc(bytes: Uint8Array<ArrayBuffer>): EmbeddedIcc | null {
  // Le bloc ICCP suit toujours l'en-tête VP8X, qui fait 18 octets après les 12 du RIFF.
  if (ascii(bytes, 12, 4) !== "VP8X" || ascii(bytes, 30, 4) !== "ICCP") return null;
  if (bytes.length < 38) return null;
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(34, true);
  return { data: bytes.subarray(38, 38 + size), isDeflated: false };
}

function parseIcc(icc: Uint8Array): ColorProfile | null {
  const view = new DataView(icc.buffer, icc.byteOffset, icc.byteLength);
  if (ascii(icc, 16, 4) !== "RGB " || ascii(icc, 20, 4) !== "XYZ ") return null;
  const tags = new Map<string, number>();
  const count = Math.min(view.getUint32(128), 100);
  for (let i = 0; i < count; i += 1) {
    tags.set(ascii(icc, 132 + i * 12, 4), view.getUint32(136 + i * 12));
  }
  // Un profil à tables 3D donne une conversion plus fine que sa matrice : non pris en charge.
  if (tags.has("A2B0")) return null;

  const column = (tag: string): Vector | null => {
    const offset = tags.get(tag);
    if (offset === undefined) return null;
    const fixed = (index: number): number => view.getInt32(offset + 8 + index * 4) / 65_536;
    return [fixed(0), fixed(1), fixed(2)];
  };
  const curve = (tag: string): Float32Array | null => {
    const offset = tags.get(tag);
    return offset === undefined ? null : readCurve(view, icc, offset);
  };
  const [red, green, blue] = [column("rXYZ"), column("gXYZ"), column("bXYZ")];
  const [redCurve, greenCurve, blueCurve] = [curve("rTRC"), curve("gTRC"), curve("bTRC")];
  if (!red || !green || !blue || !redCurve || !greenCurve || !blueCurve) return null;

  const toXyz: Matrix = [
    [red[0], green[0], blue[0]],
    [red[1], green[1], blue[1]],
    [red[2], green[2], blue[2]],
  ];
  return {
    curves: [redCurve, greenCurve, blueCurve],
    matrix: multiply(invert(SRGB_TO_XYZ), toXyz),
  };
}

/** Valeur linéaire des 256 niveaux d'une courbe ICC. */
function readCurve(view: DataView, icc: Uint8Array, offset: number): Float32Array | null {
  const type = ascii(icc, offset, 4);
  if (type === "para") return readParametricCurve(view, offset);
  if (type !== "curv") return null;
  const count = view.getUint32(offset + 8);
  if (count === 0) return tabulate((x) => x);
  if (count === 1) {
    const gamma = view.getUint16(offset + 12) / 256;
    return tabulate((x) => x ** gamma);
  }
  const entry = (index: number): number =>
    view.getUint16(offset + 12 + Math.min(index, count - 1) * 2) / 65_535;
  return tabulate((x) => {
    const position = x * (count - 1);
    const index = Math.floor(position);
    return entry(index) + (entry(index + 1) - entry(index)) * (position - index);
  });
}

function readParametricCurve(view: DataView, offset: number): Float32Array | null {
  const type = view.getUint16(offset + 8);
  const parameter = (index: number): number => view.getInt32(offset + 12 + index * 4) / 65_536;
  const g = parameter(0);
  if (type === 0) return tabulate((x) => x ** g);
  // Type 3 : une droite près du noir, puis une puissance. C'est celui de sRGB et Display P3.
  if (type !== 3) return null;
  const [a, b, c, d] = [parameter(1), parameter(2), parameter(3), parameter(4)];
  return tabulate((x) => (x >= d ? (a * x + b) ** g : c * x));
}

const tabulate = (curve: (x: number) => number): Float32Array =>
  Float32Array.from({ length: 256 }, (_, level) => curve(level / 255));

/** Niveau sRGB, de 0 à 255, de chaque valeur linéaire. */
const buildEncodeTable = (): Uint8ClampedArray =>
  Uint8ClampedArray.from({ length: ENCODE_STEPS + 1 }, (_, step) => {
    const linear = step / ENCODE_STEPS;
    return 255 * (linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055);
  });

function multiply(a: Matrix, b: Matrix): Matrix {
  const row = (line: Vector): Vector => {
    const cell = (column: 0 | 1 | 2): number =>
      line[0] * b[0][column] + line[1] * b[1][column] + line[2] * b[2][column];
    return [cell(0), cell(1), cell(2)];
  };
  return [row(a[0]), row(a[1]), row(a[2])];
}

function invert([[a, b, c], [d, e, f], [g, h, i]]: Matrix): Matrix {
  const determinant = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  const scale = (value: number): number => value / determinant;
  return [
    [scale(e * i - f * h), scale(c * h - b * i), scale(b * f - c * e)],
    [scale(f * g - d * i), scale(a * i - c * g), scale(c * d - a * f)],
    [scale(d * h - e * g), scale(b * g - a * h), scale(a * e - b * d)],
  ];
}

const ascii = (bytes: Uint8Array, offset: number, length: number): string =>
  String.fromCharCode(...bytes.subarray(offset, offset + length));
