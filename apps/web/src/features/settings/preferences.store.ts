// Ce dont le site se souvient : thème, dernier mode, dernier écran.

import type { Mode } from "@ashpaw/core";
import { SCREENS } from "../navigation/screens";
import {
  preparePreferences,
  DEFAULT_PREFERENCES,
  type Preferences,
  type Theme,
} from "./preferences";
import { readStored, writeStored } from "../../shared/platform/storage";
import { create } from "zustand";

const KEY = "preferences";
const PATHS = SCREENS.map(({ path }) => path);

const usePreferencesStore = create<Preferences>()(() => preparePreferences(readStored(KEY), PATHS));

export const useTheme = (): Theme => usePreferencesStore((state) => state.theme);

/** `null` : suivre le mode par défaut. */
export const useLastMode = (): Mode | null => usePreferencesStore((state) => state.mode);

export const useLastScreen = (): string | null => usePreferencesStore((state) => state.lastScreen);

/** Lecture hors d'un composant, pour les autres services. */
export const readPreferences = (): Preferences => usePreferencesStore.getState();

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
