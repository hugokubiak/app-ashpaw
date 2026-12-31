// Lecture des dimensions d'une image avec sharp, sans décoder ses pixels.
//
// Sections : 1. Imports · 2. Fonction exportée

// ─── 1. Imports ───
import sharp from "sharp";
import type { ImageFacts } from "../../entity/image.js";
import { MAX_NODE_MEGAPIXELS } from "../../entity/limits.js";
import type { FileReject } from "../../entity/reject.js";
import { prepareImageFacts } from "../../utils/image-facts.js";
import { err, type Result } from "../../utils/result.js";

// ─── 2. Fonction exportée ───
export async function readImage(bytes: Uint8Array): Promise<Result<ImageFacts, FileReject>> {
  try {
    // Seul l'en-tête est lu : la limite de pixels est appliquée ensuite, avec un code précis.
    const metadata = await sharp(bytes, { animated: true, limitInputPixels: false }).metadata();
    const frames = metadata.pages ?? 1;
    // Les images d'une animation sont empilées : la hauteur d'une seule est pageHeight.
    const height = metadata.pageHeight ?? metadata.autoOrient.height;
    return prepareImageFacts(
      { width: metadata.autoOrient.width, height, frames },
      MAX_NODE_MEGAPIXELS,
    );
  } catch {
    return err({ kind: "unreadable" });
  }
}
