// Réglages techniques de chaque mode, avec ou sans surcharges. Seule source de ces valeurs dans
// tout le dépôt.
//
// Sections : 1. Imports · 2. Dto des surcharges · 3. Types sûrs · 4. Constantes du domaine
// · 5. Préparation des surcharges · 6. Fonctions exportées · 7. Fonctions privées

// ─── 1. Imports ───
import { MAX_WEBP_SIDE } from "../image/limits.js";
import { err, ok, type Result } from "../result.js";
import type { Mode } from "./mode.js";

// ─── 2. Dto des surcharges ───
export type ImageOverridesDto = {
  readonly quality?: unknown;
  readonly effort?: unknown;
  readonly maxDimension?: unknown;
};

export type VideoOverridesDto = {
  readonly level?: unknown;
  readonly maxShortSide?: unknown;
  readonly audioBitrate?: unknown;
};

// ─── 3. Types sûrs ───
export type ImagePreset = {
  /** Qualité WebP, de 0 à 100. */
  readonly quality: number;
  /** Effort de l'encodeur WebP, de 0 (rapide) à 6 (lent). */
  readonly effort: number;
  /** Plus grand côté en pixels, `null` pour garder la taille d'origine. */
  readonly maxDimension: number | null;
};

/** Niveau de qualité demandé à l'encodeur vidéo du navigateur, qui n'a pas de CRF. */
export type VideoLevel = "high" | "medium" | "low";

export type VideoPreset = {
  readonly level: VideoLevel;
  /** Petit côté en pixels, `null` pour garder la taille d'origine. */
  readonly maxShortSide: number | null;
  /** Débit du son, en bits par seconde. */
  readonly audioBitrate: number;
};

export type ImageOverrides = Partial<ImagePreset>;
export type VideoOverrides = Partial<VideoPreset>;

/** Une surcharge de preset a une valeur impossible. */
export type OverrideReject = {
  readonly kind: "invalid-override";
  readonly field: keyof ImagePreset | keyof VideoPreset;
};

// ─── 4. Constantes du domaine ───
export const VIDEO_LEVELS = ["high", "medium", "low"] as const satisfies readonly VideoLevel[];

export const IMAGE_PRESETS: Readonly<Record<Mode, ImagePreset>> = {
  quality: { quality: 90, effort: 5, maxDimension: null },
  balanced: { quality: 78, effort: 4, maxDimension: null },
  performance: { quality: 60, effort: 4, maxDimension: 1920 },
};

export const VIDEO_PRESETS: Readonly<Record<Mode, VideoPreset>> = {
  quality: { level: "high", maxShortSide: null, audioBitrate: 192_000 },
  balanced: { level: "medium", maxShortSide: null, audioBitrate: 128_000 },
  performance: { level: "low", maxShortSide: 1080, audioBitrate: 96_000 },
};

/** Bornes acceptées pour une surcharge, comprises. */
export const OVERRIDE_RANGES = {
  quality: { min: 0, max: 100 },
  effort: { min: 0, max: 6 },
  maxDimension: { min: 1, max: MAX_WEBP_SIDE },
  maxShortSide: { min: 2, max: MAX_WEBP_SIDE },
  audioBitrate: { min: 32_000, max: 320_000 },
} as const;

// ─── 5. Préparation des surcharges ───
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

// ─── 6. Fonctions exportées ───
export const resolveImagePreset = (mode: Mode, overrides: ImageOverrides = {}): ImagePreset => ({
  ...IMAGE_PRESETS[mode],
  ...overrides,
});

export const resolveVideoPreset = (mode: Mode, overrides: VideoOverrides = {}): VideoPreset => ({
  ...VIDEO_PRESETS[mode],
  ...overrides,
});

// ─── 7. Fonctions privées ───
const invalid = (field: OverrideReject["field"]): Result<never, OverrideReject> =>
  err({ kind: "invalid-override", field });

function isInRange(value: unknown, field: keyof typeof OVERRIDE_RANGES): value is number {
  const { min, max } = OVERRIDE_RANGES[field];
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

const isVideoLevel = (value: unknown): value is VideoLevel =>
  VIDEO_LEVELS.some((level) => level === value);
