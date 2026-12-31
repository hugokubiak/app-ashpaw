// Lecture de l'en-tête d'une image, sans la décoder. Sert à refuser une image immense avant
// que le navigateur ne réserve sa mémoire.
//
// Sections : 1. Imports · 2. Constantes locales · 3. Préparation (aucune ici : une valeur
// illisible rend null) · 4. Fonctions exportées · 5. Fonctions privées

// ─── 1. Imports ───
import type { ImageKind } from "../entity/media.js";
import type { Size } from "./resize.js";

// ─── 2. Constantes locales ───
/** Marqueurs JPEG qui portent les dimensions : C0 à CF, sauf trois qui ont un autre rôle. */
const NOT_A_FRAME = [0xc4, 0xc8, 0xcc];
const JPEG_SCAN = 0xda;
const ISPE = [0x69, 0x73, 0x70, 0x65];
const IEND = [0x49, 0x45, 0x4e, 0x44];
const MAX_BOX_SCAN = 65_536;

// ─── 4. Fonctions exportées ───
/** Dimensions déclarées par le fichier, avant orientation. `null` si elles sont introuvables. */
export function readDeclaredSize(bytes: Uint8Array, format: ImageKind): Size | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    return readSize(view, format);
  } catch {
    // Lecture après la fin du fichier.
    return null;
  }
}

/** Dit si la fin d'un JPEG ou d'un PNG manque. Certains navigateurs l'affichent quand même. */
export function isTruncated(bytes: Uint8Array, format: ImageKind): boolean {
  if (format === "png") return lastIndexOf(bytes, IEND, 0) === -1;
  if (format !== "jpeg") return false;
  const scan = listJpegSegments(bytes).find(({ marker }) => marker === JPEG_SCAN);
  return scan === undefined || lastIndexOf(bytes, [0xff, 0xd9], scan.start) === -1;
}

/** Contenu d'un segment, sans son marqueur ni sa taille. */
export type JpegSegment = {
  readonly marker: number;
  readonly start: number;
  readonly end: number;
};

/** Segments d'un JPEG, jusqu'au début des pixels compris. */
export function listJpegSegments(bytes: Uint8Array): readonly JpegSegment[] {
  const segments: JpegSegment[] = [];
  let offset = 2;
  while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1] ?? 0;
    // Octets de remplissage permis avant un marqueur.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    const end = offset + 2 + (bytes[offset + 2] ?? 0) * 256 + (bytes[offset + 3] ?? 0);
    segments.push({ marker, start: offset + 4, end });
    if (marker === JPEG_SCAN) break;
    offset = end;
  }
  return segments;
}

export type PngChunk = { readonly type: string; readonly start: number; readonly end: number };

/** Blocs d'un PNG, jusqu'au début des pixels. */
export function listPngChunks(bytes: Uint8Array): readonly PngChunk[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: PngChunk[] = [];
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (type === "IDAT") break;
    const end = offset + 8 + view.getUint32(offset);
    chunks.push({ type, start: offset + 8, end });
    offset = end + 4;
  }
  return chunks;
}

// ─── 5. Fonctions privées ───
function readSize(view: DataView, format: ImageKind): Size | null {
  switch (format) {
    case "png":
      return { width: view.getUint32(16), height: view.getUint32(20) };
    case "gif":
      return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
    case "bmp":
      return readBmpSize(view);
    case "webp":
      return readWebpSize(view);
    case "jpeg":
      return readJpegSize(view);
    case "avif":
    case "heic":
      return readIspeSize(view);
    case "tiff":
      return null;
  }
}

function readBmpSize(view: DataView): Size {
  // En-tête d'origine (12 octets) : dimensions sur 16 bits.
  if (view.getUint32(14, true) === 12) {
    return { width: view.getUint16(18, true), height: view.getUint16(20, true) };
  }
  // Une hauteur négative veut dire que les lignes sont rangées de haut en bas.
  return { width: view.getInt32(18, true), height: Math.abs(view.getInt32(22, true)) };
}

function readWebpSize(view: DataView): Size | null {
  const chunk = String.fromCharCode(...[12, 13, 14, 15].map((offset) => view.getUint8(offset)));
  if (chunk === "VP8X") {
    const uint24 = (offset: number): number =>
      view.getUint16(offset, true) + view.getUint8(offset + 2) * 65_536;
    return { width: uint24(24) + 1, height: uint24(27) + 1 };
  }
  if (chunk === "VP8L") {
    const bits = view.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8 ") {
    return {
      width: view.getUint16(26, true) & 0x3fff,
      height: view.getUint16(28, true) & 0x3fff,
    };
  }
  return null;
}

function readJpegSize(view: DataView): Size | null {
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  const frame = listJpegSegments(bytes).find(
    ({ marker }) => marker >= 0xc0 && marker <= 0xcf && !NOT_A_FRAME.includes(marker),
  );
  if (frame === undefined) return null;
  return { width: view.getUint16(frame.start + 3), height: view.getUint16(frame.start + 1) };
}

/** HEIC et AVIF : la plus grande boîte `ispe`, les autres étant des tuiles ou des miniatures. */
function readIspeSize(view: DataView): Size | null {
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  let largest: Size | null = null;
  const end = Math.min(bytes.length - 16, MAX_BOX_SCAN);
  for (let offset = 0; offset <= end; offset += 1) {
    if (!matches(bytes, ISPE, offset)) continue;
    const size = { width: view.getUint32(offset + 8), height: view.getUint32(offset + 12) };
    if (largest === null || size.width * size.height > largest.width * largest.height) {
      largest = size;
    }
  }
  return largest;
}

const matches = (bytes: Uint8Array, pattern: readonly number[], offset: number): boolean =>
  pattern.every((byte, index) => bytes[offset + index] === byte);

function lastIndexOf(bytes: Uint8Array, pattern: readonly number[], from: number): number {
  for (let offset = bytes.length - pattern.length; offset >= from; offset -= 1) {
    if (matches(bytes, pattern, offset)) return offset;
  }
  return -1;
}
