// Décodeurs JPEG, PNG et WebP en WebAssembly, chargés au premier fichier de chaque format.
//
// Sections : 1. Imports · 2. Fonction exportée · 3. Fonctions privées

// ─── 1. Imports ───
import type { ImageKind } from "../../entity/media.js";
import type { Pixels } from "../../utils/orientation.js";

// ─── 2. Fonction exportée ───
/**
 * Pixels tels qu'ils sont rangés, orientation EXIF non appliquée. `null` si le format n'a pas de
 * décodeur ici, ou si le fichier est refusé.
 */
export async function decodeWithWasm(
  bytes: Uint8Array<ArrayBuffer>,
  format: ImageKind,
): Promise<Pixels | null> {
  try {
    switch (format) {
      case "jpeg":
        return await decodeJpeg(bytes);
      case "png": {
        const { default: decode } = await import("@jsquash/png/decode.js");
        return toImage(await decode(toBuffer(bytes)));
      }
      case "webp": {
        const { default: decode } = await import("@jsquash/webp/decode.js");
        return toImage(await decode(toBuffer(bytes)));
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

// ─── 3. Fonctions privées ───
async function decodeJpeg(bytes: Uint8Array<ArrayBuffer>): Promise<Pixels> {
  const { default: decode, init } = await import("@jsquash/jpeg/decode.js");
  try {
    return toImage(await decode(toBuffer(bytes)));
  } catch (error) {
    // libjpeg arrête son module sur une erreur : il en faut un neuf pour le fichier suivant.
    await init();
    throw error;
  }
}

/** Les décodeurs lisent tout le tampon : une vue partielle doit être copiée. */
const toBuffer = (bytes: Uint8Array<ArrayBuffer>): ArrayBuffer =>
  bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer;

const toImage = ({ width, height, data }: ImageData): Pixels => ({
  width,
  height,
  data: new Uint8ClampedArray(data),
});
