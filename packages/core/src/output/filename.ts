// Noms des fichiers produits.
//
// Sections : 1. Imports · 2. Constantes locales (aucune ici) · 3. Préparation (aucune ici)
// · 4. Fonctions exportées · 5. Fonctions privées

// ─── 1. Imports ───
import type { ImageOutput, VideoOutput } from "../entity/media.js";

// ─── 4. Fonctions exportées ───
/** `IMG_2041.jpg` devient `IMG_2041.webp`. */
export const outputName = (name: string, output: ImageOutput | VideoOutput): string =>
  `${splitExtension(name).stem}.${output}`;

/** Rend chaque nom unique : le deuxième `a.webp` devient `a-2.webp`. L'ordre est conservé. */
export function dedupeNames(names: readonly string[]): readonly string[] {
  // Windows et macOS confondent majuscules et minuscules.
  const used = new Set<string>();
  return names.map((name) => {
    const { stem, extension } = splitExtension(name);
    let candidate = name;
    for (let copy = 2; used.has(candidate.toLowerCase()); copy += 1) {
      candidate = `${stem}-${String(copy)}${extension}`;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

/** `ashpaw-2026-12-31.zip`, à la date locale de l'utilisateur. */
export function archiveName(now: Date): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `ashpaw-${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.zip`;
}

// ─── 5. Fonctions privées ───
/** Un point en tête de nom n'annonce pas une extension : `.photo` n'en a pas. */
function splitExtension(name: string): { readonly stem: string; readonly extension: string } {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return { stem: name, extension: "" };
  return { stem: name.slice(0, dot), extension: name.slice(dot) };
}
