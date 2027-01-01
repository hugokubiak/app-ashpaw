// Décisions prises avant de traiter un fichier. Le moteur les applique sans rien choisir.
//
// Sections : Imports · Fonctions exportées · Fonctions privées

// ─── Imports ───
import {
  IMAGE_KINDS,
  type ImageKind,
  type MediaKind,
  VIDEO_KINDS,
  type VideoKind,
} from "../media/media.js";
import type { FileReject } from "../media/reject.js";
import type { Mode } from "../mode/mode.js";
import { type ImageOverrides, resolveImagePreset } from "../mode/presets.js";
import { err, ok, type Result } from "../result.js";
import type { ImageFacts, ImagePlan } from "./image.js";
import { MAX_WEBP_SIDE } from "./limits.js";
import { fitWithin } from "./resize.js";

// ─── Fonctions exportées ───
export type Route =
  | { readonly media: "image"; readonly format: ImageKind }
  | { readonly media: "video"; readonly format: VideoKind };

/** Choisit le moteur d'un fichier, ou le refuse si son format n'est jamais pris en charge. */
export function planRoute(kind: MediaKind): Result<Route, FileReject> {
  if (isOneOf(IMAGE_KINDS, kind)) return ok({ media: "image", format: kind });
  if (isOneOf(VIDEO_KINDS, kind)) return ok({ media: "video", format: kind });
  return err({ kind: "refused-format", format: kind });
}

/** Décide tout ce que l'encodeur doit faire. `canAnimate` : cet encodeur garde les animations. */
export function planImage(
  facts: ImageFacts,
  mode: Mode,
  { overrides, canAnimate }: { readonly overrides?: ImageOverrides; readonly canAnimate: boolean },
): ImagePlan {
  const preset = resolveImagePreset(mode, overrides);
  // Une image plus grande que ce que le WebP sait contenir est réduite, quel que soit le mode.
  const target = fitWithin(facts, Math.min(preset.maxDimension ?? MAX_WEBP_SIDE, MAX_WEBP_SIDE));
  return {
    output: "webp",
    quality: preset.quality,
    effort: preset.effort,
    width: target.width,
    height: target.height,
    keepAnimation: canAnimate && facts.frames > 1,
  };
}

/** Choisit le fichier à rendre : l'original, si le résultat pèse autant ou plus. */
export const planOutput = (
  originalSize: number,
  resultSize: number,
  keepLighterOriginal: boolean,
): "result" | "original" =>
  keepLighterOriginal && resultSize >= originalSize ? "original" : "result";

// ─── Fonctions privées ───
const isOneOf = <T extends MediaKind>(kinds: readonly T[], kind: MediaKind): kind is T =>
  kinds.some((candidate) => candidate === kind);
