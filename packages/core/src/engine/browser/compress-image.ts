// Compression d'une image dans le navigateur. À appeler depuis un Web Worker.
//
// Sections : 1. Imports · 2. Fonction exportée · 3. Moteur

// ─── 1. Imports ───
import type { CompressedImage, ImageOptions } from "../../entity/image.js";
import type { Mode } from "../../entity/mode.js";
import type { FileReject } from "../../entity/reject.js";
import { ok, type Result } from "../../utils/result.js";
import { resizeTo } from "../../utils/resample.js";
import { runImage, type ImageEngine } from "../pipeline.js";
import { decodeImage } from "./decode.js";
import { encodeImage } from "./encode-image.js";

// ─── 2. Fonction exportée ───
export const compressImage = (
  bytes: Uint8Array<ArrayBuffer>,
  mode: Mode,
  options?: ImageOptions,
): Promise<Result<CompressedImage, FileReject>> => runImage(browserEngine, bytes, mode, options);

// ─── 3. Moteur ───
const browserEngine: ImageEngine = {
  canAnimate: false,
  open: async (bytes, format) => {
    const decoded = await decodeImage(bytes, format);
    if (!decoded.ok) return decoded;
    const { pixels, facts } = decoded.value;
    return ok({ facts, encode: (plan) => encodeImage(resizeTo(pixels, facts, plan), plan) });
  },
};
