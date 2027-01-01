// Messages échangés entre un écran et le Web Worker du moteur.
//
// Sections : 1. Imports · 2. Types sûrs

// ─── 1. Imports ───
import type { CompressedImage, ImageOptions } from "../image/image.js";
import type { Mode } from "../mode/mode.js";
import type { FileReject } from "../media/reject.js";
import type { Result } from "../result.js";

// ─── 2. Types sûrs ───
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
