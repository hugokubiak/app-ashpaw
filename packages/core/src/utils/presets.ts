// Preset d'un mode, avec ou sans surcharges.
//
// Sections : 1. Imports · 2. Constantes locales (aucune ici : les valeurs sont dans
// entity/presets.ts) · 3. Préparation des surcharges · 4. Fonctions exportées · 5. Fonctions privées

// ─── 1. Imports ───
import type { Mode } from "../entity/mode.js";
import {
  IMAGE_PRESETS,
  OVERRIDE_RANGES,
  VIDEO_LEVELS,
  VIDEO_PRESETS,
  type ImageOverrides,
  type ImageOverridesDto,
  type ImagePreset,
  type VideoLevel,
  type VideoOverrides,
  type VideoOverridesDto,
  type VideoPreset,
} from "../entity/presets.js";
import type { OverrideReject } from "../entity/reject.js";
import { err, ok, type Result } from "./result.js";

// ─── 3. Préparation des surcharges ───
/** Vérifie les réglages d'un utilisateur. Un champ absent garde la valeur du mode. */
export function prepareImageOverrides(
  dto: ImageOverridesDto,
): Result<ImageOverrides, OverrideReject> {
  const { quality, effort, maxDimension } = dto;
  if (quality !== undefined && !isInRange(quality, "quality")) return invalid("quality");
  if (effort !== undefined && !isInRange(effort, "effort")) return invalid("effort");
  if (maxDimension !== undefined && maxDimension !== null) {
    if (!isInRange(maxDimension, "maxDimension")) return invalid("maxDimension");
  }
  return ok({
    ...(quality !== undefined && { quality }),
    ...(effort !== undefined && { effort }),
    ...(maxDimension !== undefined && { maxDimension }),
  });
}

/** Vérifie les réglages d'un utilisateur. Un champ absent garde la valeur du mode. */
export function prepareVideoOverrides(
  dto: VideoOverridesDto,
): Result<VideoOverrides, OverrideReject> {
  const { level, maxShortSide, audioBitrate } = dto;
  if (level !== undefined && !isVideoLevel(level)) return invalid("level");
  if (maxShortSide !== undefined && maxShortSide !== null) {
    if (!isInRange(maxShortSide, "maxShortSide")) return invalid("maxShortSide");
  }
  if (audioBitrate !== undefined && !isInRange(audioBitrate, "audioBitrate")) {
    return invalid("audioBitrate");
  }
  return ok({
    ...(level !== undefined && { level }),
    ...(maxShortSide !== undefined && { maxShortSide }),
    ...(audioBitrate !== undefined && { audioBitrate }),
  });
}

// ─── 4. Fonctions exportées ───
export const resolveImagePreset = (mode: Mode, overrides: ImageOverrides = {}): ImagePreset => ({
  ...IMAGE_PRESETS[mode],
  ...overrides,
});

export const resolveVideoPreset = (mode: Mode, overrides: VideoOverrides = {}): VideoPreset => ({
  ...VIDEO_PRESETS[mode],
  ...overrides,
});

// ─── 5. Fonctions privées ───
const invalid = (field: OverrideReject["field"]): Result<never, OverrideReject> =>
  err({ kind: "invalid-override", field });

function isInRange(value: unknown, field: keyof typeof OVERRIDE_RANGES): value is number {
  const { min, max } = OVERRIDE_RANGES[field];
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

const isVideoLevel = (value: unknown): value is VideoLevel =>
  VIDEO_LEVELS.some((level) => level === value);
