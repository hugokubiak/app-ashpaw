// Décisions prises avant de traiter un fichier. Le moteur les applique sans rien choisir.
//
// Sections : 1. Imports · 2. Constantes locales (aucune ici : les valeurs sont dans entity/)
// · 3. Préparation (aucune ici) · 4. Fonctions exportées · 5. Fonctions privées

// ─── 1. Imports ───
import {
  IMAGE_KINDS,
  VIDEO_KINDS,
  type ImageKind,
  type MediaKind,
  type VideoKind,
} from "../entity/media.js";
import type { FileReject } from "../entity/reject.js";
import { err, ok, type Result } from "./result.js";

// ─── 4. Fonctions exportées ───
export type Route =
  | { readonly media: "image"; readonly format: ImageKind }
  | { readonly media: "video"; readonly format: VideoKind };

/** Choisit le moteur d'un fichier, ou le refuse si son format n'est jamais pris en charge. */
export function planRoute(kind: MediaKind): Result<Route, FileReject> {
  if (isOneOf(IMAGE_KINDS, kind)) return ok({ media: "image", format: kind });
  if (isOneOf(VIDEO_KINDS, kind)) return ok({ media: "video", format: kind });
  return err({ kind: "refused-format", format: kind });
}

// ─── 5. Fonctions privées ───
const isOneOf = <T extends MediaKind>(kinds: readonly T[], kind: MediaKind): kind is T =>
  kinds.some((candidate) => candidate === kind);
