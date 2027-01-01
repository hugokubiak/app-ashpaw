// Côté Worker du moteur : reçoit des fichiers, rend des résultats.
//
// Sections : Imports · Fonctions exportées

// ─── Imports ───
import type { EngineRequest, EngineResponse } from "../messages.js";
import { compressImage } from "./compress-image.js";

// ─── Fonctions exportées ───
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
