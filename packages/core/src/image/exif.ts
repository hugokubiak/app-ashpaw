// Lecture des données EXIF d'un JPEG, d'un PNG ou d'un WebP.
//
// Sections : 1. Imports · 2. Constantes locales · 3. Préparation · 4. Fonctions exportées
// · 5. Fonctions privées

// ─── 1. Imports ───
import type { MetadataKind } from "../entity/image.js";
import type { ImageKind } from "../entity/media.js";
import { findIcc } from "./color-profile.js";
import { listJpegSegments, listPngChunks } from "./image-header.js";

// ─── 2. Constantes locales ───
const LITTLE_ENDIAN = 0x4949;
const EXIF_HEADER = 0x45786966;
const TAGS = {
  make: 0x010f,
  model: 0x0110,
  orientation: 0x0112,
  dateTime: 0x0132,
  artist: 0x013b,
  copyright: 0x8298,
  exifDirectory: 0x8769,
  gpsDirectory: 0x8825,
  dateTimeOriginal: 0x9003,
  ownerName: 0xa430,
  serialNumber: 0xa431,
} as const;

/** De 1 (droite) à 8, selon la norme EXIF. */
export type Orientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

// ─── 3. Préparation ───
/** 1 si l'orientation est absente ou illisible. */
export function readOrientation(bytes: Uint8Array, format: ImageKind): Orientation {
  const value = readTags(bytes, format).get(TAGS.orientation) ?? 1;
  return isOrientation(value) ? value : 1;
}

// ─── 4. Fonctions exportées ───
/** Ce que le fichier dit de son auteur, de son appareil ou de son lieu, à montrer une fois retiré. */
export function listMetadata(
  bytes: Uint8Array<ArrayBuffer>,
  format: ImageKind,
): readonly MetadataKind[] {
  const tags = readTags(bytes, format);
  const has = (...names: (keyof typeof TAGS)[]): boolean =>
    names.some((name) => tags.has(TAGS[name]));
  const found: [MetadataKind, boolean][] = [
    ["location", has("gpsDirectory")],
    ["device", has("make", "model", "serialNumber")],
    ["date", has("dateTime", "dateTimeOriginal")],
    ["author", has("artist", "copyright", "ownerName")],
    ["color-profile", findIcc(bytes, format) !== null],
  ];
  return found.filter(([, isPresent]) => isPresent).map(([kind]) => kind);
}

// ─── 5. Fonctions privées ───
type View = { readonly data: DataView; readonly isLittle: boolean };

/** Étiquettes des deux premiers répertoires, avec leur valeur quand elle tient sur 16 bits. */
function readTags(bytes: Uint8Array, format: ImageKind): ReadonlyMap<number, number> {
  const tags = new Map<number, number>();
  try {
    const exif = findExif(bytes, format);
    if (exif === null) return tags;
    const data = new DataView(exif.buffer, exif.byteOffset, exif.byteLength);
    const view = { data, isLittle: data.getUint16(0) === LITTLE_ENDIAN };
    const details = readDirectory(view, data.getUint32(4, view.isLittle), tags);
    if (details !== null) readDirectory(view, details, tags);
  } catch {
    // Lecture après la fin du bloc : ce qui a été lu avant reste valable.
  }
  return tags;
}

/** Remplit `tags` et rend la position du répertoire de détails, s'il y en a un. */
function readDirectory(
  { data, isLittle }: View,
  directory: number,
  tags: Map<number, number>,
): number | null {
  let details: number | null = null;
  const count = data.getUint16(directory, isLittle);
  for (let entry = 0; entry < count; entry += 1) {
    const offset = directory + 2 + entry * 12;
    const tag = data.getUint16(offset, isLittle);
    tags.set(tag, data.getUint16(offset + 8, isLittle));
    if (tag === TAGS.exifDirectory) details = data.getUint32(offset + 8, isLittle);
  }
  return details;
}

function findExif(bytes: Uint8Array, format: ImageKind): Uint8Array | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (format === "jpeg") {
    const segment = listJpegSegments(bytes).find(
      ({ marker, start }) => marker === 0xe1 && view.getUint32(start) === EXIF_HEADER,
    );
    return segment === undefined ? null : bytes.subarray(segment.start + 6, segment.end);
  }
  if (format === "png") {
    const chunk = listPngChunks(bytes).find(({ type }) => type === "eXIf");
    return chunk === undefined ? null : bytes.subarray(chunk.start, chunk.end);
  }
  return format === "webp" ? findWebpExif(bytes, view) : null;
}

function findWebpExif(bytes: Uint8Array, view: DataView): Uint8Array | null {
  // Blocs RIFF : nom, taille en petit-boutiste, contenu aligné sur deux octets.
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (String.fromCharCode(...bytes.subarray(offset, start - 4)) === "EXIF") {
      // Certains logiciels gardent l'en-tête "Exif\0\0" du JPEG.
      const hasHeader = view.getUint32(start) === EXIF_HEADER;
      return bytes.subarray(start + (hasHeader ? 6 : 0), start + size);
    }
    offset = start + size + (size % 2);
  }
  return null;
}

const isOrientation = (value: number): value is Orientation => value >= 1 && value <= 8;
