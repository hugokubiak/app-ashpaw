// Décodage d'une image par le navigateur.
//
// Sections : 1. Imports · 2. Fonction exportée

// ─── 1. Imports ───
import type { ImageFacts } from "../../entity/image.js";
import { MAX_BROWSER_MEGAPIXELS } from "../../entity/limits.js";
import { BROWSER_IMAGE_KINDS, type ImageKind } from "../../entity/media.js";
import type { FileReject } from "../../entity/reject.js";
import { convertToSrgb, readColorProfile } from "../../utils/color-profile.js";
import { countFrames } from "../../utils/detect.js";
import { prepareImageFacts } from "../../utils/image-facts.js";
import { isTruncated, readDeclaredSize } from "../../utils/image-header.js";
import { err, ok, type Result } from "../../utils/result.js";
import { readPixels } from "./read-pixels.js";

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

  // Sans conversion par le navigateur quand le profil est lu ici : ils ne la font pas tous.
  const profile = readColorProfile(bytes, format);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes], { type: `image/${format}` }), {
      imageOrientation: "from-image",
      premultiplyAlpha: "none",
      colorSpaceConversion: profile === null ? "default" : "none",
    });
  } catch {
    const alwaysDecodable = BROWSER_IMAGE_KINDS.some((known) => known === format);
    return err(alwaysDecodable ? { kind: "unreadable" } : { kind: "no-decoder", format });
  }
  const facts = prepareImageFacts(
    { width: bitmap.width, height: bitmap.height },
    MAX_BROWSER_MEGAPIXELS,
  );
  const pixels = facts.ok ? readPixels(bitmap, format) : null;
  bitmap.close();
  if (!facts.ok) return facts;
  if (pixels === null) return err({ kind: "no-decoder", format });
  if (profile !== null) convertToSrgb(pixels, profile);
  return ok({ pixels, facts: { ...facts.value, frames: countFrames(bytes, format) } });
}
