// Compression d'une image dans Node, avec sharp.
//
// Sections : 1. Imports · 2. Fonction exportée · 3. Moteur

// ─── 1. Imports ───
import type { CompressedImage, ImageOptions } from "../../entity/image.js";
import { NODE_IMAGE_KINDS } from "../../entity/media.js";
import type { Mode } from "../../entity/mode.js";
import type { FileReject } from "../../entity/reject.js";
import { err, ok, type Result } from "../../utils/result.js";
import { runImage, type ImageEngine } from "../pipeline.js";
import { encodeImage } from "./encode-image.js";
import { readImage } from "./read-image.js";

// ─── 2. Fonction exportée ───
export const compressImage = (
  bytes: Uint8Array<ArrayBuffer>,
  mode: Mode,
  options?: ImageOptions,
): Promise<Result<CompressedImage, FileReject>> => runImage(nodeEngine, bytes, mode, options);

// ─── 3. Moteur ───
const nodeEngine: ImageEngine = {
  canAnimate: true,
  open: async (bytes, format) => {
    if (!NODE_IMAGE_KINDS.some((known) => known === format)) {
      return err({ kind: "no-decoder", format });
    }
    const facts = await readImage(bytes);
    if (!facts.ok) return facts;
    return ok({
      facts: facts.value,
      encode: (plan) => encodeImage(bytes, facts.value, plan),
    });
  },
};
