// Encodage en WebP avec libwebp en WebAssembly, ou avec l'encodeur du navigateur en secours.
//
// Sections : 1. Imports · 2. Fonction exportée · 3. Fonctions privées

// ─── 1. Imports ───
import type { ImagePlan } from "../../entity/image.js";
import type { FileReject } from "../../entity/reject.js";
import { err, ok, type Result } from "../../utils/result.js";

// ─── 2. Fonction exportée ───
/** `pixels` est déjà aux dimensions du plan. */
export async function encodeImage(
  pixels: Uint8ClampedArray<ArrayBuffer>,
  plan: ImagePlan,
): Promise<Result<Uint8Array<ArrayBuffer>, FileReject>> {
  const image = new ImageData(pixels, plan.width, plan.height);
  return (await encodeWithLibwebp(image, plan)) ?? (await encodeNatively(image, plan));
}

// ─── 3. Fonctions privées ───
/** `null` si le WebAssembly ne se charge pas ou échoue : l'encodeur natif prend le relais. */
async function encodeWithLibwebp(
  image: ImageData,
  { quality, effort }: ImagePlan,
): Promise<Result<Uint8Array<ArrayBuffer>, never> | null> {
  try {
    // Chargé à la première image seulement.
    const { default: encode } = await import("@jsquash/webp/encode.js");
    return ok(new Uint8Array(await encode(image, { quality, method: effort })));
  } catch {
    return null;
  }
}

async function encodeNatively(
  image: ImageData,
  { output, quality }: ImagePlan,
): Promise<Result<Uint8Array<ArrayBuffer>, FileReject>> {
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext("2d");
  if (context === null) return err({ kind: "no-encoder", output });
  context.putImageData(image, 0, 0);
  const type = `image/${output}`;
  const blob = await canvas.convertToBlob({ type, quality: quality / 100 });
  // Un navigateur sans encodeur WebP rend du PNG sans prévenir.
  if (blob.type !== type) return err({ kind: "no-encoder", output });
  return ok(new Uint8Array(await blob.arrayBuffer()));
}
