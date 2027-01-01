// Retire les métadonnées d'une image sans toucher à ses pixels.
//
// Seuls les blocs utiles à l'affichage sont recopiés, dont le profil de couleur. L'orientation
// EXIF est réécrite seule. Ce qui suit la fin de l'image (vidéo d'une photo animée, seconde
// image, données du fabricant) disparaît.
//
// Sections : 1. Imports · 2. Constantes locales · 3. Préparation (aucune ici)
// · 4. Fonctions exportées · 5. Fonctions privées

// ─── 1. Imports ───
import type { ImageKind } from "../entity/media.js";
import { readOrientation, type Orientation } from "./exif.js";

// ─── 2. Constantes locales ───
type Bytes = Uint8Array<ArrayBuffer>;

const JPEG = { start: 0xd8, end: 0xd9, scan: 0xda, app0: 0xe0, exif: 0xe1, icc: 0xe2 };
/** Dit au décodeur comment lire les couleurs d'un JPEG venu d'Adobe. */
const JPEG_ADOBE = 0xee;
const JPEG_COMMENT = 0xfe;

const PNG_KEPT = new Set(
  "IHDR PLTE IDAT IEND tRNS gAMA cHRM sRGB iCCP cICP sBIT bKGD pHYs acTL fcTL fdAT".split(" "),
);
const WEBP_KEPT = new Set(["VP8X", "ICCP", "ANIM", "ANMF", "ALPH", "VP8 ", "VP8L"]);
const WEBP_FLAGS = { exif: 0x08, xmp: 0x04 };
/** Extensions GIF qui règlent la boucle d'une animation ou ses couleurs. */
const GIF_KEPT = ["NETSCAPE2.0", "ANIMEXTS1.0", "ICCRGBG1012"];

// ─── 4. Fonctions exportées ───
/** `null` si ce format ne peut pas être nettoyé, ou si le fichier est mal formé. */
export function stripMetadata(bytes: Bytes, format: ImageKind): Bytes | null {
  try {
    switch (format) {
      case "jpeg":
        return stripJpeg(bytes);
      case "png":
        return stripPng(bytes);
      case "webp":
        return stripWebp(bytes);
      case "gif":
        return stripGif(bytes);
      case "avif":
      case "heic":
        return blankIsoItems(bytes);
      case "bmp":
        // Ce format n'a pas de métadonnées.
        return bytes;
      case "tiff":
        return null;
    }
  } catch {
    // Lecture après la fin du fichier.
    return null;
  }
}

// ─── 5. Fonctions privées ───
function stripJpeg(bytes: Bytes): Bytes | null {
  const view = viewOf(bytes);
  const orientation = readOrientation(bytes, "jpeg");
  const parts: Uint8Array[] = [Uint8Array.of(0xff, JPEG.start)];
  let hasOrientation = orientation === 1;
  let offset = 2;
  for (;;) {
    if (view.getUint8(offset) !== 0xff) return null;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === JPEG.end) {
      parts.push(Uint8Array.of(0xff, JPEG.end));
      return concat(parts);
    }
    // L'en-tête JFIF doit rester en premier : l'orientation se place après lui.
    if (!hasOrientation && marker !== JPEG.app0) {
      const exif = concat([ascii("Exif\0\0"), orientationExif(orientation)]);
      parts.push(Uint8Array.of(0xff, JPEG.exif, 0, exif.length + 2), exif);
      hasOrientation = true;
    }
    let end = offset + 2 + view.getUint16(offset + 2);
    if (marker === JPEG.scan) end = findScanEnd(view, end);
    if (end > bytes.length) return null;
    if (isJpegSegmentKept(bytes, marker, offset)) parts.push(bytes.subarray(offset, end));
    offset = end;
  }
}

function isJpegSegmentKept(bytes: Bytes, marker: number, offset: number): boolean {
  if (marker === JPEG_COMMENT) return false;
  if (marker < JPEG.app0 || marker > 0xef) return true;
  if (marker === JPEG.app0 || marker === JPEG_ADOBE) return true;
  // APP2 porte aussi la liste des images jointes, qui ne sont pas gardées.
  return marker === JPEG.icc && text(bytes, offset + 4, 12) === "ICC_PROFILE\0";
}

/** Dans les pixels, FF n'est un marqueur que s'il n'est suivi ni de 00, ni d'une reprise. */
function findScanEnd(view: DataView, start: number): number {
  for (let offset = start; ; offset += 1) {
    if (view.getUint8(offset) !== 0xff) continue;
    const next = view.getUint8(offset + 1);
    if (next !== 0 && next !== 0xff && (next < 0xd0 || next > 0xd7)) return offset;
  }
}

function stripPng(bytes: Bytes): Bytes | null {
  const view = viewOf(bytes);
  const orientation = readOrientation(bytes, "png");
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  for (let offset = 8; ;) {
    const end = offset + 12 + view.getUint32(offset);
    const type = text(bytes, offset + 4, 4);
    if (end > bytes.length) return null;
    if (PNG_KEPT.has(type)) parts.push(bytes.subarray(offset, end));
    if (type === "IHDR" && orientation !== 1) {
      parts.push(pngChunk("eXIf", orientationExif(orientation)));
    }
    if (type === "IEND") return concat(parts);
    offset = end;
  }
}

function stripWebp(bytes: Bytes): Bytes | null {
  const view = viewOf(bytes);
  const orientation = readOrientation(bytes, "webp");
  const parts: Uint8Array[] = [];
  const riffEnd = Math.min(bytes.length, 8 + view.getUint32(4, true));
  for (let offset = 12; offset + 8 <= riffEnd;) {
    const type = text(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const end = offset + 8 + size + (size % 2);
    if (offset + 8 + size > bytes.length) return null;
    if (WEBP_KEPT.has(type)) {
      const chunk = bytes.slice(offset, end);
      if (type === "VP8X") {
        const flags = (chunk[8] ?? 0) & ~(WEBP_FLAGS.exif | WEBP_FLAGS.xmp);
        chunk[8] = orientation === 1 ? flags : flags | WEBP_FLAGS.exif;
      }
      parts.push(chunk);
    }
    offset = end;
  }
  if (orientation !== 1) {
    const exif = orientationExif(orientation);
    parts.push(ascii("EXIF"), uint32(exif.length, true), exif);
  }
  const body = concat(parts);
  return concat([ascii("RIFF"), uint32(body.length + 4, true), ascii("WEBP"), body]);
}

function stripGif(bytes: Bytes): Bytes | null {
  const view = viewOf(bytes);
  const tableSize = (flags: number): number =>
    (flags & 0x80) === 0 ? 0 : 3 * 2 ** ((flags & 7) + 1);
  const skipSubBlocks = (start: number): number => {
    let offset = start;
    while (view.getUint8(offset) !== 0) offset += view.getUint8(offset) + 1;
    return offset + 1;
  };
  let offset = 13 + tableSize(view.getUint8(10));
  const parts: Uint8Array[] = [bytes.subarray(0, offset)];
  for (;;) {
    const block = view.getUint8(offset);
    // Fin du fichier.
    if (block === 0x3b) {
      parts.push(Uint8Array.of(0x3b));
      return concat(parts);
    }
    const start = offset;
    if (block === 0x2c) {
      offset = skipSubBlocks(offset + 10 + tableSize(view.getUint8(offset + 9)) + 1);
      parts.push(bytes.subarray(start, offset));
    } else if (block === 0x21) {
      const label = view.getUint8(offset + 1);
      offset = skipSubBlocks(offset + 2);
      const isApplicationKept = label === 0xff && GIF_KEPT.includes(text(bytes, start + 3, 11));
      // F9 règle la durée et la transparence d'une image.
      if (label === 0xf9 || isApplicationKept) parts.push(bytes.subarray(start, offset));
    } else {
      return null;
    }
  }
}

/**
 * AVIF et HEIC rangent leurs métadonnées dans des éléments repérés par leur position dans le
 * fichier. En retirer un décalerait les autres : son contenu est remplacé par des zéros.
 */
function blankIsoItems(bytes: Bytes): Bytes | null {
  const meta = findBox(bytes, "meta", 0, bytes.length);
  if (meta === null) return null;
  const [start, end] = [meta.start + 4, meta.end];
  const items = findBox(bytes, "iinf", start, end);
  const locations = findBox(bytes, "iloc", start, end);
  if (items === null || locations === null) return null;
  const personal = listMetadataItems(bytes, items);
  const output = bytes.slice();
  if (personal.size === 0) return output;
  const data = findBox(bytes, "idat", start, end);
  for (const { id, from, to } of listExtents(bytes, locations, data?.start ?? 0)) {
    if (!personal.has(id)) continue;
    if (to > bytes.length) return null;
    output.fill(0, from, to);
  }
  return output;
}

type Box = { readonly start: number; readonly end: number };

/** Première boîte de ce type, sans son en-tête. */
function findBox(bytes: Bytes, type: string, from: number, to: number): Box | null {
  const view = viewOf(bytes);
  for (let offset = from; offset + 8 <= to;) {
    const size = view.getUint32(offset);
    const isLarge = size === 1;
    const length = isLarge
      ? Number(view.getBigUint64(offset + 8))
      : size === 0
        ? to - offset
        : size;
    if (length < 8) return null;
    if (text(bytes, offset + 4, 4) === type) {
      return { start: offset + (isLarge ? 16 : 8), end: Math.min(to, offset + length) };
    }
    offset += length;
  }
  return null;
}

/** Numéros des éléments EXIF et XMP. */
function listMetadataItems(bytes: Bytes, { start, end }: Box): ReadonlySet<number> {
  const view = viewOf(bytes);
  const found = new Set<number>();
  let offset = start + (view.getUint8(start) === 0 ? 6 : 8);
  while (offset + 8 <= end) {
    const size = view.getUint32(offset);
    if (size < 8) break;
    // Un élément `infe` : version, options, numéro, protection, puis type.
    const version = view.getUint8(offset + 8);
    const id = version === 3 ? view.getUint32(offset + 12) : view.getUint16(offset + 12);
    const type = text(bytes, offset + (version === 3 ? 18 : 16), 4);
    if (version >= 2 && (type === "Exif" || type === "mime")) found.add(id);
    offset += size;
  }
  return found;
}

function* listExtents(
  bytes: Bytes,
  { start }: Box,
  dataStart: number,
): Generator<{ readonly id: number; readonly from: number; readonly to: number }> {
  const view = viewOf(bytes);
  let offset = start;
  const read = (size: number): number => {
    let value = 0;
    for (let i = 0; i < size; i += 1) value = value * 256 + view.getUint8(offset + i);
    offset += size;
    return value;
  };
  const version = read(1);
  read(3);
  const sizes = read(2);
  const [offsetSize, lengthSize, baseSize] = [sizes >> 12, (sizes >> 8) & 15, (sizes >> 4) & 15];
  const indexSize = version === 0 ? 0 : sizes & 15;
  const count = read(version < 2 ? 2 : 4);
  for (let item = 0; item < count; item += 1) {
    const id = read(version < 2 ? 2 : 4);
    // Méthode 1 : les positions partent de la boîte `idat`, pas du début du fichier.
    const method = version === 0 ? 0 : read(2) & 15;
    read(2);
    const base = read(baseSize) + (method === 1 ? dataStart : 0);
    const extents = read(2);
    for (let extent = 0; extent < extents; extent += 1) {
      read(indexSize);
      const from = base + read(offsetSize);
      yield { id, from, to: from + read(lengthSize) };
    }
  }
}

/** Bloc TIFF qui ne contient que l'orientation. */
const orientationExif = (orientation: Orientation): Uint8Array =>
  Uint8Array.of(
    ...[0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8],
    // Un seul champ : 0x0112, un entier de 16 bits, une valeur.
    ...[0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0],
    ...[0, 0, 0, 0],
  );

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const body = concat([ascii(type), data]);
  return concat([uint32(data.length, false), body, uint32(crc32(body), false)]);
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

function uint32(value: number, isLittle: boolean): Uint8Array {
  const bytes = new Uint8Array(4);
  viewOf(bytes).setUint32(0, value, isLittle);
  return bytes;
}

function concat(parts: readonly Uint8Array[]): Bytes {
  const output = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

const ascii = (value: string): Uint8Array =>
  Uint8Array.from(value, (character) => character.charCodeAt(0));

const text = (bytes: Uint8Array, offset: number, length: number): string =>
  String.fromCharCode(...bytes.subarray(offset, offset + length));

const viewOf = (bytes: Uint8Array): DataView =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
