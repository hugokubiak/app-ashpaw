// Le mode choisi : le dernier utilisé, sinon celui des réglages. Seule source de ce choix.
//
// Sections : 1. Imports · 2. État privé · 3. Hooks de lecture · 4. Actions

// ─── 1. Imports ───
import type { Mode } from "@ashpaw/core";
import { readPreferences, rememberMode, resetPreferences, useLastMode } from "./preferences.store";
import { changeSettings, readSettings, resetSettings, useDefaultMode } from "./settings.store";

// ─── 2. État privé ───
type Listener = (mode: Mode) => void;

const listeners = new Set<Listener>();

// ─── 3. Hooks de lecture ───
export function useMode(): Mode {
  const last = useLastMode();
  const byDefault = useDefaultMode();
  return last ?? byDefault;
}

/** Lecture hors d'un composant, pour les autres fichiers. */
export const readMode = (): Mode => readPreferences().mode ?? readSettings().mode;

/** Prévient à chaque choix, même si le mode reste le même : un choix vaut pour tous les fichiers. */
export function followMode(listener: Listener): void {
  listeners.add(listener);
}

// ─── 4. Actions ───
export function chooseMode(mode: Mode): void {
  rememberMode(mode);
  notify();
}

/** Change le mode par défaut, et oublie le dernier choix pour que ce réglage se voie. */
export function setDefaultMode(mode: Mode): void {
  changeSettings({ mode });
  rememberMode(null);
  notify();
}

/** Remet les réglages et les préférences par défaut. Les fichiers restent dans la file. */
export function resetAll(): void {
  resetSettings();
  resetPreferences();
  notify();
}

function notify(): void {
  const mode = readMode();
  for (const listener of listeners) listener(mode);
}
