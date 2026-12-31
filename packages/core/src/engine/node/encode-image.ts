// Encodage d'une image en WebP avec sharp.
//
// Sections : 1. Imports · 2. Fonction exportée

// ─── 1. Imports ───
import sharp from "sharp";
import type { ImagePlan } from "../../entity/image.js";
import { MAX_NODE_MEGAPIXELS } from "../../entity/limits.js";
import type { FileReject } from "../../entity/reject.js";
import { err, ok, type Result } from "../../utils/result.js";

// ─── 2. Fonction exportée ───
/**
 * Applique le plan. sharp convertit en sRGB d'après le profil de l'image, et n'écrit aucune
 * métadonnée tant qu'on ne le demande pas.
 */
export async function encodeImage(
  bytes: Uint8Array,
  plan: ImagePlan,
): Promise<Result<Uint8Array, FileReject>> {
  try {
    const output = await sharp(bytes, {
      animated: plan.keepAnimation,
      limitInputPixels: MAX_NODE_MEGAPIXELS * 1_000_000,
    })
      .autoOrient()
      .resize(plan.width, plan.height, { fit: "fill", withoutEnlargement: true })
      .webp({ quality: plan.quality, effort: plan.effort })
      .toBuffer();
    return ok(new Uint8Array(output));
  } catch {
    // Fichier tronqué ou corrompu : sharp ne le découvre qu'en décodant les pixels.
    return err({ kind: "unreadable" });
  }
}
