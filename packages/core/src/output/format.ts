// Mise en forme des nombres affichés.
//
// Sections : 1. Imports · 2. Constantes locales · 3. Préparation (aucune ici)
// · 4. Fonctions exportées

// ─── 1. Imports ───
import type { Dimensions } from "../image/image.js";

// ─── 2. Constantes locales ───
const NO_BREAK_SPACE = "\u00a0";
const MINUS = "\u2212";
const UNITS = { fr: ["o", "Ko", "Mo", "Go"], en: ["B", "KB", "MB", "GB"] } as const;

// ─── 4. Fonctions exportées ───
/** « 10,7 Mo ». Une décimale à partir du Mo, et en dessous de 100 seulement. */
export function formatBytes(bytes: number, locale: string): string {
  const units = locale.startsWith("fr") ? UNITS.fr : UNITS.en;
  let value = bytes;
  let index = 0;
  // 999,6 Ko s'arrondirait à 1000 Ko : on passe au Mo dès cet arrondi.
  while (Math.round(value) >= 1000 && index < units.length - 1) {
    value /= 1000;
    index += 1;
  }
  const maximumFractionDigits = index >= 2 && value < 99.95 ? 1 : 0;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value);
  return `${number}${NO_BREAK_SPACE}${units[index] ?? ""}`;
}

/** « −88 % ». Jamais −100 % tant qu'il reste quelque chose, ni −0 % pour un gain infime. */
export function formatGain(before: number, after: number, locale: string): string {
  const change = before === 0 ? 0 : after / before - 1;
  const rounded = Math.round(Math.abs(change) * 100);
  const percent = change < 0 && after > 0 ? Math.min(99, rounded) : rounded;
  const sign = percent === 0 ? "" : change < 0 ? MINUS : "+";
  return `${sign}${new Intl.NumberFormat(locale, { style: "percent" }).format(percent / 100)}`;
}

/** « 50,4 ». Arrondi vers le haut, pour ne jamais afficher « 50 Mpx, maximum 50 ». */
export const formatMegapixels = (megapixels: number, locale: string): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 1, roundingMode: "ceil" }).format(
    megapixels,
  );

/** « 4032 × 3024 » */
export const formatDimensions = ({ width, height }: Dimensions): string =>
  `${String(width)} × ${String(height)}`;
