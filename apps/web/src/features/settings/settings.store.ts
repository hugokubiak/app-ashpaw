// Réglages de l'écran Réglages. Chacun prend effet tout de suite.

import type { Mode } from "@ashpaw/core";
import { create } from "zustand";
import { prepareSettings, DEFAULT_SETTINGS, type Settings } from "./settings";
import { readStored, writeStored } from "../../shared/platform/storage";

const KEY = "settings";

const useSettingsStore = create<Settings>()(() => prepareSettings(readStored(KEY)));

export const useSettings = (): Settings => useSettingsStore();

export const useDefaultMode = (): Mode => useSettingsStore((state) => state.mode);

/** Lecture hors d'un composant, pour les autres services. */
export const readSettings = (): Settings => useSettingsStore.getState();

export function changeSettings(changes: Partial<Settings>): void {
  useSettingsStore.setState(changes);
  writeStored(KEY, useSettingsStore.getState());
}

export function resetSettings(): void {
  changeSettings(DEFAULT_SETTINGS);
}
