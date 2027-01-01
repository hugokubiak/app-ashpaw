// Compression d'une image dans Node, avec sharp.
//
// Sections : Imports · Fonctions exportées · Fonctions privées

// ─── Imports ───
import type { CompressedImage, ImageOptions } from "../../image/image.js";
import { NODE_IMAGE_KINDS } from "../../media/media.js";
import type { FileReject } from "../../media/reject.js";
import type { Mode } from "../../mode/mode.js";
import { err, ok, type Result } from "../../result.js";
import { type ImageEngine, runImage } from "../pipeline.js";
import { encodeImage } from "./encode-image.js";
import { readImage } from "./read-image.js";

// ─── Fonctions exportées ───
export const compressImage = (
  bytes: Uint8Array<ArrayBuffer>,
  mode: Mode,
  options?: ImageOptions,
): Promise<Result<CompressedImage, FileReject>> => runImage(nodeEngine, bytes, mode, options);

// ─── Fonctions privées ───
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
