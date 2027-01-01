// Réduction d'une image, avec un filtre de Lanczos. Une seule implémentation pour le navigateur
// et Node : chaque navigateur et chaque bibliothèque réduit un peu différemment.
//
// Sections : 1. Imports · 2. Constantes locales · 3. Préparation (aucune ici)
// · 4. Fonctions exportées · 5. Fonctions privées

// ─── 1. Imports ───
import type { Size } from "./resize.js";

// ─── 2. Constantes locales ───
const LOBES = 3;

/** Pour chaque pixel de sortie : le premier pixel lu, puis `taps` poids dont la somme vaut 1. */
type Kernel = {
  readonly taps: number;
  readonly starts: Int32Array;
  readonly weights: Float32Array;
};

// ─── 4. Fonctions exportées ───
/** Réduit des pixels RVBA. La couleur est pondérée par la transparence, pour des bords nets. */
export function resample(
  source: Uint8ClampedArray,
  from: Size,
  to: Size,
): Uint8ClampedArray<ArrayBuffer> {
  const horizontal = buildKernel(from.width, to.width);
  const vertical = buildKernel(from.height, to.height);
  const output = new Uint8ClampedArray(to.width * to.height * 4);
  const rowLength = to.width * 4;
  // Seules les lignes utiles à la ligne de sortie en cours restent en mémoire.
  const rows = Array.from({ length: vertical.taps }, () => ({
    index: -1,
    values: new Float32Array(rowLength),
  }));
  const sums = new Float32Array(rowLength);

  for (let y = 0; y < to.height; y += 1) {
    sums.fill(0);
    const start = vertical.starts[y] ?? 0;
    for (let tap = 0; tap < vertical.taps; tap += 1) {
      const weight = vertical.weights[y * vertical.taps + tap] ?? 0;
      const index = start + tap;
      const row = rows[index % vertical.taps];
      if (weight === 0 || row === undefined) continue;
      if (row.index !== index) {
        reduceRow(source, index * from.width * 4, horizontal, row.values);
        row.index = index;
      }
      for (let i = 0; i < rowLength; i += 1) {
        sums[i] = (sums[i] ?? 0) + weight * (row.values[i] ?? 0);
      }
    }
    writeRow(sums, output, y * rowLength);
  }
  return output;
}

/** Réduit des pixels aux dimensions voulues, ou les rend tels quels s'ils y sont déjà. */
export const resizeTo = <T extends Uint8ClampedArray>(
  source: T,
  from: Size,
  to: Size,
): T | Uint8ClampedArray<ArrayBuffer> =>
  from.width === to.width && from.height === to.height ? source : resample(source, from, to);

// ─── 5. Fonctions privées ───
/** Réduit une ligne en largeur. En sortie, la couleur est multipliée par la transparence. */
function reduceRow(
  source: Uint8ClampedArray,
  rowStart: number,
  { taps, starts, weights }: Kernel,
  output: Float32Array,
): void {
  for (let x = 0; x < starts.length; x += 1) {
    let red = 0;
    let green = 0;
    let blue = 0;
    let alpha = 0;
    let offset = rowStart + (starts[x] ?? 0) * 4;
    for (let tap = x * taps; tap < (x + 1) * taps; tap += 1) {
      const covered = (weights[tap] ?? 0) * (source[offset + 3] ?? 0);
      red += covered * (source[offset] ?? 0);
      green += covered * (source[offset + 1] ?? 0);
      blue += covered * (source[offset + 2] ?? 0);
      alpha += covered;
      offset += 4;
    }
    output[x * 4] = red;
    output[x * 4 + 1] = green;
    output[x * 4 + 2] = blue;
    output[x * 4 + 3] = alpha;
  }
}

/** Divise la couleur par la transparence. L'arrondi et les bornes viennent du tableau de sortie. */
function writeRow(sums: Float32Array, output: Uint8ClampedArray, start: number): void {
  for (let i = 0; i < sums.length; i += 4) {
    const alpha = sums[i + 3] ?? 0;
    if (alpha <= 0) continue;
    output[start + i] = (sums[i] ?? 0) / alpha;
    output[start + i + 1] = (sums[i + 1] ?? 0) / alpha;
    output[start + i + 2] = (sums[i + 2] ?? 0) / alpha;
    output[start + i + 3] = alpha;
  }
}

function buildKernel(from: number, to: number): Kernel {
  const scale = from / to;
  // Le filtre s'élargit avec la réduction, pour que chaque pixel d'origine compte.
  const stretch = Math.max(1, scale);
  const radius = LOBES * stretch;
  const taps = Math.min(from, Math.ceil(radius * 2) + 1);
  const starts = new Int32Array(to);
  const weights = new Float32Array(to * taps);
  for (let i = 0; i < to; i += 1) {
    const center = (i + 0.5) * scale;
    const start = Math.min(Math.max(0, Math.floor(center - radius)), from - taps);
    starts[i] = start;
    const raw = Array.from({ length: taps }, (_, tap) =>
      lanczos((start + tap + 0.5 - center) / stretch),
    );
    const total = raw.reduce((sum, weight) => sum + weight, 0);
    raw.forEach((weight, tap) => {
      weights[i * taps + tap] = weight / total;
    });
  }
  return { taps, starts, weights };
}

function lanczos(x: number): number {
  if (x === 0) return 1;
  if (Math.abs(x) >= LOBES) return 0;
  const angle = Math.PI * x;
  return (LOBES * Math.sin(angle) * Math.sin(angle / LOBES)) / (angle * angle);
}
