// Ce dont le site se souvient : thème, dernier mode, dernier écran.
//
// Sections : 1. Imports · 2. État privé · 3. Hooks de lecture · 4. Actions

// ─── 1. Imports ───
import type { Mode } from "@ashpaw/core";
import { create } from "zustand";
import { SCREENS } from "../entity/screens";
import { preparePreferences } from "../../utils/preferences.utils";
import { readStored, writeStored } from "../api/storage";
import { DEFAULT_PREFERENCES, type Preferences, type Theme } from "../entity/preferences";

// ─── 2. État privé ───
const KEY = "preferences";
const PATHS = SCREENS.map(({ path }) => path);

const usePreferencesStore = create<Preferences>()(() => preparePreferences(readStored(KEY), PATHS));

// ─── 3. Hooks de lecture ───
export const useTheme = (): Theme => usePreferencesStore((state) => state.theme);

export const useLastScreen = (): string | null => usePreferencesStore((state) => state.lastScreen);

/** Lecture hors d'un composant, pour les autres services. */
export const readPreferences = (): Preferences => usePreferencesStore.getState();

// ─── 4. Actions ───
export const setTheme = (theme: Theme): void => {
  save({ theme });
};

/** `null` : suivre à nouveau le mode par défaut. */
export const rememberMode = (mode: Mode | null): void => {
  save({ mode });
};

export const rememberScreen = (lastScreen: string): void => {
  if (usePreferencesStore.getState().lastScreen !== lastScreen) save({ lastScreen });
};

export const resetPreferences = (): void => {
  save(DEFAULT_PREFERENCES);
};

function save(changes: Partial<Preferences>): void {
  usePreferencesStore.setState(changes);
  writeStored(KEY, usePreferencesStore.getState());
}
