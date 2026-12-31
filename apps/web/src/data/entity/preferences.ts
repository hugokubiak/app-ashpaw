// Ce dont le site se souvient d'une visite à l'autre.
//
// Sections : 1. Imports · 2. Dto · 3. Types sûrs · 4. Constantes

// ─── 1. Imports ───
import type { Mode } from "@ashpaw/core";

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
