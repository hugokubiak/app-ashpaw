// Vérification des faits lus dans une image.
//
// Sections : Imports · Préparation · Fonctions privées

// ─── Imports ───
import type { ImageFacts, ImageFactsDto } from "./image.js";
import type { FileReject } from "../media/reject.js";
import { err, ok, type Result } from "../result.js";

// ─── Préparation ───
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

// ─── Fonctions privées ───
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
