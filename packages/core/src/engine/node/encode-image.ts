// Encodage d'une image en WebP avec sharp.
//
// Sections : 1. Imports · 2. Fonction exportée · 3. Fonctions privées

// ─── 1. Imports ───
import sharp, { type Sharp } from "sharp";
import type { ImageFacts, ImagePlan } from "../../entity/image.js";
import { MAX_NODE_MEGAPIXELS } from "../../entity/limits.js";
import type { FileReject } from "../../entity/reject.js";
import { resample } from "../../utils/resample.js";
import { err, ok, type Result } from "../../utils/result.js";

// ─── 2. Fonction exportée ───
/**
 * Applique le plan. sharp convertit en sRGB d'après le profil de l'image, et n'écrit aucune
 * métadonnée tant qu'on ne le demande pas.
 */
export async function encodeImage(
  bytes: Uint8Array,
  facts: ImageFacts,
  plan: ImagePlan,
): Promise<Result<Uint8Array<ArrayBuffer>, FileReject>> {
  try {
    const image = sharp(bytes, {
      animated: plan.keepAnimation,
      limitInputPixels: MAX_NODE_MEGAPIXELS * 1_000_000,
    }).autoOrient();
    const resized = await resize(image, facts, plan);
    const output = await resized.webp({ quality: plan.quality, effort: plan.effort }).toBuffer();
    return ok(new Uint8Array(output));
  } catch {
    // Fichier tronqué ou corrompu : sharp ne le découvre qu'en décodant les pixels.
    return err({ kind: "unreadable" });
  }
}

// ─── 3. Fonctions privées ───
async function resize(image: Sharp, facts: ImageFacts, plan: ImagePlan): Promise<Sharp> {
  const { width, height } = plan;
  if (width === facts.width && height === facts.height) return image;
  // sharp sait réduire toutes les images d'une animation à la fois.
  if (plan.keepAnimation) return image.resize(width, height, { fit: "fill" });
  const pixels = await image.toColourspace("srgb").ensureAlpha().raw().toBuffer();
  const source = new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.length);
  return sharp(resample(source, facts, plan), { raw: { width, height, channels: 4 } });
}
