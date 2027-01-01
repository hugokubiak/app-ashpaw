// Réglages choisis dans l'écran Réglages, gardés dans le navigateur.
//
// Sections : 1. Imports · 2. Dto · 3. Types sûrs · 4. Constantes · 5. Préparation

// ─── 1. Imports ───
import { DEFAULT_MODE, MODES, type Mode } from "@ashpaw/core";
import { isRecord, pick } from "../../shared/lib/parse";

// ─── 2. Dto ───
export type SettingsDto = {
  readonly mode?: unknown;
  readonly keepLighterOriginal?: unknown;
  readonly animations?: unknown;
};

// ─── 3. Types sûrs ───
export type AnimationChoice = (typeof ANIMATION_CHOICES)[number];

export type Settings = {
  readonly mode: Mode;
  readonly keepLighterOriginal: boolean;
  /** Que faire d'un GIF animé, qui perd son animation dans le navigateur. */
  readonly animations: AnimationChoice;
};

// ─── 4. Constantes ───
export const ANIMATION_CHOICES = ["ask", "always"] as const;

export const DEFAULT_SETTINGS: Settings = {
  mode: DEFAULT_MODE,
  keepLighterOriginal: true,
  animations: "ask",
};

// ─── 5. Préparation ───
/** Chaque champ absent ou illisible reprend sa valeur par défaut, sans toucher aux autres. */
export function prepareSettings(value: unknown): Settings {
  const dto: SettingsDto = isRecord(value) ? value : {};
  return {
    mode: pick(MODES, dto.mode, DEFAULT_SETTINGS.mode),
    keepLighterOriginal:
      typeof dto.keepLighterOriginal === "boolean"
        ? dto.keepLighterOriginal
        : DEFAULT_SETTINGS.keepLighterOriginal,
    animations: pick(ANIMATION_CHOICES, dto.animations, DEFAULT_SETTINGS.animations),
  };
}
