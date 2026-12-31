// Décisions prises avant de traiter un fichier. Le moteur les applique sans rien choisir.
//
// Sections : 1. Imports · 2. Constantes locales (aucune ici : les valeurs sont dans entity/)
// · 3. Préparation (aucune ici) · 4. Fonctions exportées · 5. Fonctions privées

// ─── 1. Imports ───
import type { ImageFacts, ImagePlan } from "../entity/image.js";
import { MAX_WEBP_SIDE } from "../entity/limits.js";
import {
  IMAGE_KINDS,
  VIDEO_KINDS,
  type ImageKind,
  type MediaKind,
  type VideoKind,
} from "../entity/media.js";
import type { Mode } from "../entity/mode.js";
import type { ImageOverrides } from "../entity/presets.js";
import type { FileReject } from "../entity/reject.js";
import { resolveImagePreset } from "./presets.js";
import { fitWithin } from "./resize.js";
import { err, ok, type Result } from "./result.js";

// ─── 4. Fonctions exportées ───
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

// ─── 5. Fonctions privées ───
const isOneOf = <T extends MediaKind>(kinds: readonly T[], kind: MediaKind): kind is T =>
  kinds.some((candidate) => candidate === kind);
