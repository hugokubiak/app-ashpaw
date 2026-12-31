// Côté Worker du moteur : reçoit des fichiers, rend des résultats.
//
// Sections : 1. Imports · 2. Messages · 3. Fonction exportée

// ─── 1. Imports ───
import type { CompressedImage, ImageOptions } from "../../entity/image.js";
import type { Mode } from "../../entity/mode.js";
import type { FileReject } from "../../entity/reject.js";
import type { Result } from "../../utils/result.js";
import { compressImage } from "./compress-image.js";

// ─── 2. Messages ───
export type EngineRequest = {
  readonly id: number;
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly mode: Mode;
  readonly options?: ImageOptions;
};

export type EngineResponse =
  | { readonly id: number; readonly result: Result<CompressedImage, FileReject> }
  /** Erreur imprévue, à traiter comme un bug. */
  | { readonly id: number; readonly crash: string };

// ─── 3. Fonction exportée ───
/** À appeler une fois, depuis le fichier d'entrée du Worker. */
export function startWorker(): void {
  self.addEventListener("message", ({ data }: MessageEvent<EngineRequest>) => {
    void answer(data);
  });
}

async function answer({ id, bytes, mode, options }: EngineRequest): Promise<void> {
  try {
    const result = await compressImage(bytes, mode, options);
    const response: EngineResponse = { id, result };
    // Les octets changent de propriétaire, sans copie.
    self.postMessage(response, { transfer: result.ok ? [result.value.bytes.buffer] : [] });
  } catch (error) {
    const response: EngineResponse = { id, crash: String(error) };
    self.postMessage(response);
  }
}
