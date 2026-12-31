// Décodage d'une image dans le navigateur.
//
// JPEG, PNG et WebP passent par les mêmes décodeurs WebAssembly partout : chaque navigateur a sa
// façon de convertir les couleurs et d'arrondir la transparence. Les autres formats, et les
// fichiers que ces décodeurs refusent, passent par le navigateur.
//
// Sections : 1. Imports · 2. Fonction exportée · 3. Fonctions privées

// ─── 1. Imports ───
import type { ImageFacts } from "../../entity/image.js";
import { MAX_BROWSER_MEGAPIXELS } from "../../entity/limits.js";
import { BROWSER_IMAGE_KINDS, type ImageKind } from "../../entity/media.js";
import type { FileReject } from "../../entity/reject.js";
import { convertToSrgb, findIcc, parseColorProfile } from "../../utils/color-profile.js";
import { countFrames } from "../../utils/detect.js";
import { readOrientation } from "../../utils/exif.js";
import { prepareImageFacts } from "../../utils/image-facts.js";
import { isTruncated, readDeclaredSize } from "../../utils/image-header.js";
import { applyOrientation, type Pixels } from "../../utils/orientation.js";
import { err, ok, type Result } from "../../utils/result.js";
import { decodeWithWasm } from "./decode-wasm.js";
import { inflate } from "./inflate.js";

// ─── 2. Fonction exportée ───
export type DecodedImage = {
  readonly facts: ImageFacts;
  /** Pixels RVBA en sRGB. */
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
};

/** Décode une image, orientation EXIF appliquée. D'une animation, seule la première image sort. */
export async function decodeImage(
  bytes: Uint8Array<ArrayBuffer>,
  format: ImageKind,
): Promise<Result<DecodedImage, FileReject>> {
  // Avant de décoder : une image immense saturerait la mémoire de l'appareil.
  const declared = readDeclaredSize(bytes, format);
  if (declared !== null) {
    const checked = prepareImageFacts(declared, MAX_BROWSER_MEGAPIXELS);
    if (!checked.ok) return checked;
  }
  if (isTruncated(bytes, format)) return err({ kind: "unreadable" });

  const image = (await decodeExactly(bytes, format)) ?? (await decodeNatively(bytes, format));
  if (image === null) {
    const alwaysDecodable = BROWSER_IMAGE_KINDS.some((known) => known === format);
    return err(alwaysDecodable ? { kind: "unreadable" } : { kind: "no-decoder", format });
  }
  const facts = prepareImageFacts(
    { width: image.width, height: image.height, frames: 1 },
    MAX_BROWSER_MEGAPIXELS,
  );
  if (!facts.ok) return facts;
  const frames = countFrames(bytes, format);
  return ok({ pixels: image.data, facts: { ...facts.value, frames } });
}

// ─── 3. Fonctions privées ───
/** `null` quand ce fichier demande le décodeur du navigateur. */
async function decodeExactly(
  bytes: Uint8Array<ArrayBuffer>,
  format: ImageKind,
): Promise<Pixels | null> {
  const icc = findIcc(bytes, format);
  let profile = null;
  if (icc !== null) {
    const data = icc.isDeflated ? await inflate(icc.data) : icc.data;
    profile = data === null ? null : parseColorProfile(data);
    if (profile === null) return null;
  }
  const image = await decodeWithWasm(bytes, format);
  if (image !== null && profile !== null) convertToSrgb(image.data, profile);
  // Le décodeur JPEG a déjà appliqué l'orientation, pas ceux du PNG et du WebP.
  return image === null ? null : applyOrientation(image, readOrientation(bytes, format));
}

async function decodeNatively(
  bytes: Uint8Array<ArrayBuffer>,
  format: ImageKind,
): Promise<Pixels | null> {
  if (typeof OffscreenCanvas === "undefined") return null;
  try {
    const bitmap = await createImageBitmap(new Blob([bytes], { type: `image/${format}` }), {
      imageOrientation: "from-image",
    });
    const { width, height } = bitmap;
    const context = new OffscreenCanvas(width, height).getContext("2d");
    context?.drawImage(bitmap, 0, 0);
    bitmap.close();
    return context?.getImageData(0, 0, width, height) ?? null;
  } catch {
    return null;
  }
}
