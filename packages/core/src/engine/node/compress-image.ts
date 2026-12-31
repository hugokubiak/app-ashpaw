// Compression complète d'une image dans Node : reconnaître, lire, décider, encoder.
//
// Sections : 1. Imports · 2. Fonction exportée

// ─── 1. Imports ───
import type { CompressedImage, ImageOptions } from "../../entity/image.js";
import { NODE_IMAGE_KINDS } from "../../entity/media.js";
import type { Mode } from "../../entity/mode.js";
import type { FileReject } from "../../entity/reject.js";
import { sniffKind } from "../../utils/detect.js";
import { planImage, planOutput, planRoute } from "../../utils/plan.js";
import { err, ok, type Result } from "../../utils/result.js";
import { encodeImage } from "./encode-image.js";
import { readImage } from "./read-image.js";

// ─── 2. Fonction exportée ───
export async function compressImage(
  bytes: Uint8Array,
  mode: Mode,
  { overrides = {}, keepLighterOriginal = true }: ImageOptions = {},
): Promise<Result<CompressedImage, FileReject>> {
  const kind = sniffKind(bytes);
  if (!kind.ok) return kind;
  const route = planRoute(kind.value);
  if (!route.ok) return route;
  const { format } = route.value;
  if (!NODE_IMAGE_KINDS.some((known) => known === format))
    return err({ kind: "no-decoder", format });

  const facts = await readImage(bytes);
  if (!facts.ok) return facts;
  const plan = planImage(facts.value, mode, { overrides, canAnimate: true });
  const encoded = await encodeImage(bytes, plan);
  if (!encoded.ok) return encoded;

  const before = { ...facts.value, size: bytes.length };
  const kept = planOutput(bytes.length, encoded.value.length, keepLighterOriginal);
  if (kept === "original") return ok({ kept, bytes, before, after: before });
  return ok({
    kept,
    bytes: encoded.value,
    before,
    after: {
      width: plan.width,
      height: plan.height,
      frames: plan.keepAnimation ? facts.value.frames : 1,
      size: encoded.value.length,
    },
  });
}
