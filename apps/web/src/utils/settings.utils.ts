// Lecture sûre des réglages gardés dans le navigateur.
//
// Sections : 1. Imports · 2. Constantes (aucune ici) · 3. Préparation

// ─── 1. Imports ───
import { MODES } from "@ashpaw/core";
import {
  ANIMATION_CHOICES,
  DEFAULT_SETTINGS,
  type Settings,
  type SettingsDto,
} from "../data/entity/settings";
import { isRecord, pick } from "./parse.utils";

// ─── 3. Préparation ───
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
