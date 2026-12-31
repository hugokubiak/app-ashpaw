// Messages courts affichés en bas de l'écran.
//
// Sections : 1. Imports · 2. État privé · 3. Hooks de lecture · 4. Actions

// ─── 1. Imports ───
import { create } from "zustand";

// ─── 2. État privé ───
export type Toast = { readonly id: number; readonly text: string };

const DURATION = 6000;
let lastId = 0;
const useToastStore = create<readonly Toast[]>()(() => []);

// ─── 3. Hooks de lecture ───
export const useToasts = (): readonly Toast[] => useToastStore();

// ─── 4. Actions ───
export function showToast(text: string): void {
  lastId += 1;
  const id = lastId;
  useToastStore.setState((toasts) => [...toasts, { id, text }], true);
  setTimeout(() => {
    dismissToast(id);
  }, DURATION);
}

export function dismissToast(id: number): void {
  useToastStore.setState((toasts) => toasts.filter((toast) => toast.id !== id), true);
}
