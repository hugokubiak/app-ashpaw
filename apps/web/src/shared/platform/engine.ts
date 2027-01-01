// Pont vers le Web Worker du moteur.
//
// Sections : 1. Imports · 2. Worker · 3. Une fonction par opération · 4. Fonctions privées

// ─── 1. Imports ───
import type {
  CompressedImage,
  EngineRequest,
  EngineResponse,
  FileReject,
  ImageOptions,
  Mode,
  Result,
} from "@ashpaw/core";

// ─── 2. Worker ───
type Pending = {
  readonly resolve: (result: Result<CompressedImage, FileReject>) => void;
  readonly reject: (error: Error) => void;
};

let worker: Worker | null = null;
let lastId = 0;
const pending = new Map<number, Pending>();

/** Le travail a été arrêté volontairement par `stopEngine`. */
export class EngineStoppedError extends Error {
  override readonly name = "EngineStoppedError";
}

// ─── 3. Une fonction par opération ───
/** Compresse une image. `bytes` est transféré au Worker et ne doit plus servir ensuite. */
export function compressImage(
  bytes: Uint8Array<ArrayBuffer>,
  mode: Mode,
  options: ImageOptions = {},
): Promise<Result<CompressedImage, FileReject>> {
  worker ??= createWorker();
  lastId += 1;
  const request: EngineRequest = { id: lastId, bytes, mode, options };
  const answer = new Promise<Result<CompressedImage, FileReject>>((resolve, reject) => {
    pending.set(request.id, { resolve, reject });
  });
  worker.postMessage(request, [bytes.buffer]);
  return answer;
}

/** Arrête le travail en cours. Le Worker redémarre au fichier suivant. */
export function stopEngine(): void {
  shutDown(new EngineStoppedError());
}

// ─── 4. Fonctions privées ───
function createWorker(): Worker {
  const created = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
  created.addEventListener("message", ({ data }: MessageEvent<EngineResponse>) => {
    const waiting = pending.get(data.id);
    pending.delete(data.id);
    if ("crash" in data) waiting?.reject(new Error(data.crash));
    else waiting?.resolve(data.result);
  });
  created.addEventListener("error", (event) => {
    shutDown(new Error(event.message));
  });
  return created;
}

function shutDown(error: Error): void {
  worker?.terminate();
  worker = null;
  const waiting = [...pending.values()];
  pending.clear();
  for (const { reject } of waiting) reject(error);
}
