// Étapes communes aux moteurs navigateur et Node : reconnaître, ouvrir, décider, encoder,
// choisir le fichier à rendre.
//
// Sections : 1. Imports · 2. Types d'un moteur · 3. Fonction exportée

// ─── 1. Imports ───
import type { CompressedImage, ImageFacts, ImageOptions, ImagePlan } from "../entity/image.js";
import type { ImageKind } from "../entity/media.js";
import type { Mode } from "../entity/mode.js";
import type { FileReject } from "../entity/reject.js";
import { sniffKind } from "../utils/detect.js";
import { listMetadata } from "../utils/exif.js";
import { planImage, planOutput, planRoute } from "../utils/plan.js";
import { err, ok, type Result } from "../utils/result.js";
import { stripMetadata } from "../utils/strip-metadata.js";

// ─── 2. Types d'un moteur ───
export type OpenedImage = {
  readonly facts: ImageFacts;
  readonly encode: (plan: ImagePlan) => Promise<Result<Uint8Array<ArrayBuffer>, FileReject>>;
};

export type ImageEngine = {
  readonly canAnimate: boolean;
  readonly open: (
    bytes: Uint8Array<ArrayBuffer>,
    format: ImageKind,
  ) => Promise<Result<OpenedImage, FileReject>>;
};

// ─── 3. Fonction exportée ───
export async function runImage(
  engine: ImageEngine,
  bytes: Uint8Array<ArrayBuffer>,
  mode: Mode,
  { overrides = {}, keepLighterOriginal = true }: ImageOptions = {},
): Promise<Result<CompressedImage, FileReject>> {
  const kind = sniffKind(bytes);
  if (!kind.ok) return kind;
  const route = planRoute(kind.value);
  if (!route.ok) return route;
  if (route.value.media === "video") {
    return err({ kind: "no-decoder", format: route.value.format });
  }

  const { format } = route.value;
  const opened = await engine.open(bytes, format);
  if (!opened.ok) return opened;
  const { facts, encode } = opened.value;
  const plan = planImage(facts, mode, { overrides, canAnimate: engine.canAnimate });
  const encoded = await encode(plan);
  if (!encoded.ok) return encoded;

  const before = { ...facts, size: bytes.length };
  const metadata = listMetadata(bytes, format);
  // Un original rendu tel quel garderait sa position GPS : il est nettoyé, sans réencodage.
  // S'il ne peut pas l'être, le résultat est rendu, même plus lourd.
  const original = stripMetadata(bytes, format);
  if (
    original !== null &&
    planOutput(original.length, encoded.value.length, keepLighterOriginal) === "original"
  ) {
    const left = listMetadata(original, format);
    return ok({
      kept: "original",
      bytes: original,
      before,
      after: { ...facts, size: original.length },
      removedMetadata: metadata.filter((kind) => !left.includes(kind)),
    });
  }
  const after = {
    width: plan.width,
    height: plan.height,
    frames: plan.keepAnimation ? facts.frames : 1,
    size: encoded.value.length,
  };
  return ok({ kept: "result", bytes: encoded.value, before, after, removedMetadata: metadata });
}
