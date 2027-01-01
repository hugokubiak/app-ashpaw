// Faits, plan et résultat de la compression d'une image.
//
// Sections : Imports · Dto · Types

// ─── Imports ───
import type { ImageOutput } from "../media/media.js";
import type { ImageOverrides } from "../mode/presets.js";

// ─── Dto ───
export type ImageFactsDto = {
  readonly width?: unknown;
  readonly height?: unknown;
  readonly frames?: unknown;
};

// ─── Types ───
export type Dimensions = { readonly width: number; readonly height: number };

/** Ce qu'on sait d'une image, une fois l'orientation EXIF appliquée. */
export type ImageFacts = {
  readonly width: number;
  readonly height: number;
  /** Nombre d'images d'une animation, 1 pour une image fixe. */
  readonly frames: number;
};

/** Tout ce que l'encodeur doit faire. */
export type ImagePlan = {
  readonly output: ImageOutput;
  readonly quality: number;
  readonly effort: number;
  readonly width: number;
  readonly height: number;
  readonly keepAnimation: boolean;
};

export type ImageOptions = {
  readonly overrides?: ImageOverrides;
  /** Rend l'original quand le résultat n'est pas plus léger. Activé par défaut. */
  readonly keepLighterOriginal?: boolean;
};

/** Une information sur l'auteur, son appareil ou son lieu, ou le profil de couleur converti. */
export type MetadataKind = "location" | "device" | "date" | "author" | "color-profile";

export type CompressedImage = {
  /** `original` : le résultat n'était pas plus léger, `bytes` est l'original, nettoyé. */
  readonly kept: "result" | "original";
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly before: ImageFacts & { readonly size: number };
  readonly after: ImageFacts & { readonly size: number };
  readonly removedMetadata: readonly MetadataKind[];
};
