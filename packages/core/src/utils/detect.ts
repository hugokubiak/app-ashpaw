// Type réel d'un fichier, d'après ses premiers octets. Son nom n'est jamais regardé.
//
// Sections : 1. Imports · 2. Constantes locales · 3. Préparation · 4. Fonctions exportées
// · 5. Fonctions privées

// ─── 1. Imports ───
import type { ImageKind, MediaKind } from "../entity/media.js";
import type { FileReject } from "../entity/reject.js";
import { err, ok, type Result } from "./result.js";

// ─── 2. Constantes locales ───
/** Octets à lire au début d'un fichier pour reconnaître son type. */
export const SNIFF_LENGTH = 4096;

const HEIC_BRANDS = ["heic", "heix", "heim", "heis", "hevc", "hevx", "hevm", "hevs"];
const AVIF_BRANDS = ["avif", "avis"];
const MP4_BRAND = /^(iso[m2-9]|mp4[12]|avc1|dash|3g[2p].|M4V.|MSNV|f4v |cmf[c2])$/;
// Un MOV ancien commence directement par une de ces boîtes, sans `ftyp`.
const LEGACY_MOV_BOXES = ["moov", "mdat", "wide"];
const BMP_HEADER_SIZES = [12, 40, 52, 56, 64, 108, 124];
const SVG_START =
  /^\s*(?:<\?xml[^>]*>\s*|<!--[^]*?-->\s*|<!doctype[^>[]*(?:\[[^\]]*\])?\s*>\s*)*<svg[\s>]/i;

// ─── 3. Préparation ───
/** Reconnaît un fichier. Les premiers `SNIFF_LENGTH` octets suffisent. */
export function sniffKind(bytes: Uint8Array): Result<MediaKind, FileReject> {
  if (bytes.length === 0) return err({ kind: "unreadable" });
  const kind = sniffBinary(bytes) ?? sniffSvg(bytes);
  return kind === null ? err({ kind: "unknown-format" }) : ok(kind);
}

// ─── 4. Fonctions exportées ───
/** Nombre d'images d'un GIF ou d'un WebP, 1 s'il n'est pas animé. Demande le fichier entier. */
export function countFrames(bytes: Uint8Array, format: ImageKind): number {
  if (format === "gif") return Math.max(1, countGifFrames(bytes));
  if (format === "webp") return Math.max(1, countWebpFrames(bytes));
  return 1;
}

// ─── 5. Fonctions privées ───
function countGifFrames(bytes: Uint8Array): number {
  let offset = 13 + colorTableSize(at(bytes, 10));
  let frames = 0;
  while (offset < bytes.length) {
    const block = at(bytes, offset);
    if (block === 0x21) {
      offset = skipSubBlocks(bytes, offset + 2);
    } else if (block === 0x2c) {
      frames += 1;
      // Descripteur d'image, palette locale, taille du code LZW, puis les données.
      offset = skipSubBlocks(bytes, offset + 10 + colorTableSize(at(bytes, offset + 9)) + 1);
    } else {
      break;
    }
  }
  return frames;
}

function countWebpFrames(bytes: Uint8Array): number {
  let frames = 0;
  // Blocs RIFF : nom, taille en petit-boutiste, contenu aligné sur deux octets.
  for (let offset = 12; offset + 8 <= bytes.length;) {
    if (ascii(bytes, offset, 4) === "ANMF") frames += 1;
    const size =
      at(bytes, offset + 4) +
      at(bytes, offset + 5) * 2 ** 8 +
      at(bytes, offset + 6) * 2 ** 16 +
      at(bytes, offset + 7) * 2 ** 24;
    offset += 8 + size + (size % 2);
  }
  return frames;
}

function sniffBinary(bytes: Uint8Array): MediaKind | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return sniffEbml(bytes);
  // Petit-boutiste puis gros-boutiste, en version classique (42) ou BigTIFF (43).
  if (startsWith(bytes, [0x49, 0x49, 0x2a, 0]) || startsWith(bytes, [0x49, 0x49, 0x2b, 0])) {
    return "tiff";
  }
  if (startsWith(bytes, [0x4d, 0x4d, 0, 0x2a]) || startsWith(bytes, [0x4d, 0x4d, 0, 0x2b])) {
    return "tiff";
  }
  const start = ascii(bytes, 0, 6);
  if (start === "GIF87a" || start === "GIF89a") return "gif";
  if (start.startsWith("RIFF")) return sniffRiff(bytes);
  if (start.startsWith("BM") && isBmpHeader(bytes)) return "bmp";
  return sniffBoxes(bytes);
}

function sniffRiff(bytes: Uint8Array): MediaKind | null {
  const form = ascii(bytes, 8, 4);
  if (form === "WEBP") return "webp";
  return form === "AVI " ? "avi" : null;
}

const isBmpHeader = (bytes: Uint8Array): boolean =>
  bytes.length >= 18 && BMP_HEADER_SIZES.includes(at(bytes, 14) + at(bytes, 15) * 256);

/** MP4, MOV, HEIC et AVIF partagent la même structure en boîtes. */
function sniffBoxes(bytes: Uint8Array): MediaKind | null {
  const type = ascii(bytes, 4, 4);
  if (LEGACY_MOV_BOXES.includes(type)) return "mov";
  if (type !== "ftyp") return null;
  const end = Math.min(uint32(bytes, 0), bytes.length);
  const major = ascii(bytes, 8, 4);
  const brands = [major];
  for (let offset = 16; offset + 4 <= end; offset += 4) brands.push(ascii(bytes, offset, 4));

  if (major === "qt  ") return "mov";
  if (brands.some((brand) => AVIF_BRANDS.includes(brand))) return "avif";
  if (brands.some((brand) => HEIC_BRANDS.includes(brand))) return "heic";
  // Un son seul (M4A) déclare souvent aussi une marque MP4.
  if (major === "M4A " || major === "M4B ") return null;
  return brands.some((brand) => MP4_BRAND.test(brand)) ? "mp4" : null;
}

function sniffEbml(bytes: Uint8Array): MediaKind | null {
  // Élément DocType : identifiant 0x4282, une taille sur un octet, puis le texte.
  for (let offset = 4; offset < Math.min(bytes.length, 128); offset += 1) {
    if (at(bytes, offset) !== 0x42 || at(bytes, offset + 1) !== 0x82) continue;
    const docType = ascii(bytes, offset + 3, at(bytes, offset + 2) & 0x7f).replace(/\0+$/, "");
    if (docType === "webm") return "webm";
    if (docType === "matroska") return "mkv";
  }
  return null;
}

function sniffSvg(bytes: Uint8Array): MediaKind | null {
  const hasBom = startsWith(bytes, [0xef, 0xbb, 0xbf]);
  return SVG_START.test(ascii(bytes, hasBom ? 3 : 0, SNIFF_LENGTH)) ? "svg" : null;
}

const colorTableSize = (flags: number): number =>
  (flags & 0x80) === 0 ? 0 : 3 * 2 ** ((flags & 0x07) + 1);

/** Avance jusqu'après le bloc vide qui termine une suite de sous-blocs. */
function skipSubBlocks(bytes: Uint8Array, start: number): number {
  let offset = start;
  while (offset < bytes.length && at(bytes, offset) !== 0) offset += at(bytes, offset) + 1;
  return offset + 1;
}

/** Octet à une position, 0 après la fin du fichier. */
const at = (bytes: Uint8Array, offset: number): number => bytes[offset] ?? 0;

const uint32 = (bytes: Uint8Array, offset: number): number =>
  at(bytes, offset) * 2 ** 24 +
  at(bytes, offset + 1) * 2 ** 16 +
  at(bytes, offset + 2) * 2 ** 8 +
  at(bytes, offset + 3);

const startsWith = (bytes: Uint8Array, signature: readonly number[]): boolean =>
  signature.every((byte, index) => bytes[index] === byte);

const ascii = (bytes: Uint8Array, offset: number, length: number): string =>
  String.fromCharCode(...bytes.subarray(offset, offset + length));
