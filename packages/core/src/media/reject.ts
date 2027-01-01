// Codes des erreurs attendues. Chaque outil les traduit en texte pour ses utilisateurs.
//
// Sections : 1. Imports · 2. Types sûrs

// ─── 1. Imports ───
import type { ImageKind, ImageOutput, RefusedKind, VideoKind, VideoOutput } from "./media.js";
import type { ImagePreset, VideoPreset } from "./presets.js";

// ─── 2. Types sûrs ───
/** Le fichier ne peut pas être traité. */
export type FileReject =
  /** Format reconnu, mais jamais pris en charge. */
  | { readonly kind: "refused-format"; readonly format: RefusedKind }
  /** Contenu qui ne correspond à aucun format connu. */
  | { readonly kind: "unknown-format" }
  /** Format pris en charge ailleurs, mais sans décodeur ici. */
  | { readonly kind: "no-decoder"; readonly format: ImageKind | VideoKind }
  /** Aucun encodeur ne sait produire ce format ici. */
  | { readonly kind: "no-encoder"; readonly output: ImageOutput | VideoOutput }
  /** Format connu, mais fichier vide, tronqué ou corrompu. */
  | { readonly kind: "unreadable" }
  /** Le moteur s'est arrêté pendant ce fichier, souvent par manque de mémoire. */
  | { readonly kind: "crashed" }
  | { readonly kind: "too-large"; readonly megapixels: number; readonly max: number };

/** Une surcharge de preset a une valeur impossible. */
export type OverrideReject = {
  readonly kind: "invalid-override";
  readonly field: keyof ImagePreset | keyof VideoPreset;
};

export type Reject = FileReject | OverrideReject;
