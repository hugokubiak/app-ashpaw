// Entrée pure du moteur, sans entrée-sortie. N'exporte que ce qui sert hors du core.
export type { EngineRequest, EngineResponse } from "./engine/messages.js";

export type { CompressedImage, Dimensions, ImageOptions, MetadataKind } from "./image/image.js";
export { planRoute } from "./image/plan.js";

export { SNIFF_LENGTH, countFrames, sniffKind } from "./media/detect.js";
export {
  DEFAULT_VIDEO_OUTPUT,
  NODE_IMAGE_KINDS,
  type ImageOutput,
  type MediaKind,
  type VideoOutput,
} from "./media/media.js";
export type { FileReject } from "./media/reject.js";

export { DEFAULT_MODE, MODES, type Mode } from "./mode/mode.js";

export { dedupeNames, outputName } from "./output/filename.js";
export { formatBytes, formatDimensions, formatGain, formatMegapixels } from "./output/format.js";

export { err, ok, type Result } from "./result.js";
