// Messages courts affichés en bas de l'écran.

import { create } from "zustand";

export type Toast = { readonly id: number; readonly text: string };

const DURATION = 6000;
let lastId = 0;
const useToastStore = create<readonly Toast[]>()(() => []);

export const useToasts = (): readonly Toast[] => useToastStore();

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
