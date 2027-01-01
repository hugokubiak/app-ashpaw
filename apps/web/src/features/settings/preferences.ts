// Ce dont le site se souvient d'une visite à l'autre.
//
// Sections : 1. Imports · 2. Dto · 3. Types sûrs · 4. Constantes · 5. Préparation

// ─── 1. Imports ───
import { MODES, type Mode } from "@ashpaw/core";
import { isRecord, pick } from "../../shared/lib/parse";

// ─── 2. Dto ───
export type PreferencesDto = {
  readonly theme?: unknown;
  readonly mode?: unknown;
  readonly lastScreen?: unknown;
};

// ─── 3. Types sûrs ───
export type Theme = (typeof THEMES)[number];

export type Preferences = {
  readonly theme: Theme;
  /** Dernier mode choisi dans l'écran Compresser, `null` pour suivre le mode par défaut. */
  readonly mode: Mode | null;
  /** Adresse du dernier écran ouvert, `null` à la première visite. */
  readonly lastScreen: string | null;
};

// ─── 4. Constantes ───
export const THEMES = ["system", "light", "dark"] as const;

export const DEFAULT_PREFERENCES: Preferences = { theme: "system", mode: null, lastScreen: null };

// ─── 5. Préparation ───
/** `screens` : les adresses qui existent. Un ancien écran disparu est oublié. */
export function preparePreferences(value: unknown, screens: readonly string[]): Preferences {
  const dto: PreferencesDto = isRecord(value) ? value : {};
  return {
    theme: pick(THEMES, dto.theme, DEFAULT_PREFERENCES.theme),
    mode: pick(MODES, dto.mode, null),
    lastScreen: pick(screens, dto.lastScreen, null),
  };
}
