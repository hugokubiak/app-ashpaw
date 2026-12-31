// Lecture sûre des préférences gardées dans le navigateur.
//
// Sections : 1. Imports · 2. Constantes (aucune ici) · 3. Préparation

// ─── 1. Imports ───
import { MODES } from "@ashpaw/core";
import {
  DEFAULT_PREFERENCES,
  THEMES,
  type Preferences,
  type PreferencesDto,
} from "../data/entity/preferences";
import { isRecord, pick } from "./parse.utils";

// ─── 3. Préparation ───
/** `screens` : les adresses qui existent. Un ancien écran disparu est oublié. */
export function preparePreferences(value: unknown, screens: readonly string[]): Preferences {
  const dto: PreferencesDto = isRecord(value) ? value : {};
  return {
    theme: pick(THEMES, dto.theme, DEFAULT_PREFERENCES.theme),
    mode: pick(MODES, dto.mode, null),
    lastScreen: pick(screens, dto.lastScreen, null),
  };
}
