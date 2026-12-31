// Réglages de l'écran Réglages. Chacun prend effet tout de suite.
//
// Sections : 1. Imports · 2. État privé · 3. Hooks de lecture · 4. Actions

// ─── 1. Imports ───
import { create } from "zustand";
import { prepareSettings } from "../../utils/settings.utils";
import { readStored, writeStored } from "../api/storage";
import { DEFAULT_SETTINGS, type Settings } from "../entity/settings";

// ─── 2. État privé ───
const KEY = "settings";

const useSettingsStore = create<Settings>()(() => prepareSettings(readStored(KEY)));

// ─── 3. Hooks de lecture ───
export const useSettings = (): Settings => useSettingsStore();

/** Lecture hors d'un composant, pour les autres services. */
export const readSettings = (): Settings => useSettingsStore.getState();

// ─── 4. Actions ───
export function changeSettings(changes: Partial<Settings>): void {
  useSettingsStore.setState(changes);
  writeStored(KEY, useSettingsStore.getState());
}

export function resetSettings(): void {
  changeSettings(DEFAULT_SETTINGS);
}
