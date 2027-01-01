// Compression d'une image dans le navigateur. À appeler depuis un Web Worker.
//
// Sections : Imports · Fonctions exportées · Fonctions privées

// ─── Imports ───
import type { CompressedImage, ImageOptions } from "../../image/image.js";
import type { Mode } from "../../mode/mode.js";
import type { FileReject } from "../../media/reject.js";
import { ok, type Result } from "../../result.js";
import { resizeTo } from "../../image/resample.js";
import { runImage, type ImageEngine } from "../pipeline.js";
import { decodeImage } from "./decode.js";
import { encodeImage } from "./encode-image.js";

// ─── Fonctions exportées ───
export const compressImage = (
  bytes: Uint8Array<ArrayBuffer>,
  mode: Mode,
  options?: ImageOptions,
): Promise<Result<CompressedImage, FileReject>> => runImage(browserEngine, bytes, mode, options);

// ─── Fonctions privées ───
const browserEngine: ImageEngine = {
  canAnimate: false,
  open: async (bytes, format) => {
    const decoded = await decodeImage(bytes, format);
    if (!decoded.ok) return decoded;
    const { pixels, facts } = decoded.value;
    return ok({ facts, encode: (plan) => encodeImage(resizeTo(pixels, facts, plan), plan) });
  },
};
