// Vérification des faits lus dans une image.
//
// Sections : 1. Imports · 2. Constantes locales (aucune ici : les limites arrivent en paramètre)
// · 3. Préparation · 4. Fonctions exportées (aucune ici) · 5. Fonctions privées

// ─── 1. Imports ───
import type { ImageFacts, ImageFactsDto } from "../entity/image.js";
import type { FileReject } from "../entity/reject.js";
import { err, ok, type Result } from "./result.js";

// ─── 3. Préparation ───
/** Refuse une image sans dimensions, ou trop grande pour la mémoire de l'appareil. */
export function prepareImageFacts(
  dto: ImageFactsDto,
  maxMegapixels: number,
): Result<ImageFacts, FileReject> {
  const { width, height, frames = 1 } = dto;
  if (!isCount(width) || !isCount(height) || !isCount(frames)) return err({ kind: "unreadable" });
  const megapixels = (width * height * frames) / 1_000_000;
  if (megapixels > maxMegapixels) return err({ kind: "too-large", megapixels, max: maxMegapixels });
  return ok({ width, height, frames });
}

// ─── 5. Fonctions privées ───
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
