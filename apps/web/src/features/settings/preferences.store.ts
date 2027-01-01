// Ce dont le site se souvient : thème, dernier mode, dernier écran.
//
// Sections : Imports · État privé · Hooks de lecture · Actions

// ─── Imports ───
import { create } from "zustand";
import type { Mode } from "@ashpaw/core";
import { readStored, writeStored } from "../../shared/platform/storage";
import { PATHS } from "../navigation/screens";
import {
  DEFAULT_PREFERENCES,
  type Preferences,
  preparePreferences,
  type Theme,
} from "./preferences";

// ─── État privé ───
const KEY = "preferences";

const usePreferencesStore = create<Preferences>()(() =>
  preparePreferences(readStored(KEY), Object.values(PATHS)),
);

// ─── Hooks de lecture ───
export const useTheme = (): Theme => usePreferencesStore((state) => state.theme);

/** `null` : suivre le mode par défaut. */
export const useLastMode = (): Mode | null => usePreferencesStore((state) => state.mode);

export const useLastScreen = (): string | null => usePreferencesStore((state) => state.lastScreen);

/** Lecture hors d'un composant, pour les autres services. */
export const readPreferences = (): Preferences => usePreferencesStore.getState();

// ─── Actions ───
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
