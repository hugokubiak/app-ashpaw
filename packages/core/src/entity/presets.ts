// Réglages techniques de chaque mode. Seule source de ces valeurs dans tout le dépôt.
//
// Sections : 1. Imports · 2. Dto des surcharges · 3. Types sûrs · 4. Constantes du domaine

// ─── 1. Imports ───
import { MAX_WEBP_SIDE } from "./limits.js";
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
