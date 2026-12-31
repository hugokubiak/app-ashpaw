// Formats de fichiers reconnus et produits.
//
// Sections : 1. Imports (aucun ici) · 2. Types sûrs · 3. Constantes du domaine

// ─── 2. Types sûrs ───
export type ImageKind = (typeof IMAGE_KINDS)[number];
export type VideoKind = (typeof VIDEO_KINDS)[number];

/** Formats reconnus pour être refusés avec un message précis. */
export type RefusedKind = (typeof REFUSED_KINDS)[number];

export type MediaKind = ImageKind | VideoKind | RefusedKind;

export type ImageOutput = "webp";
export type VideoOutput = "mp4" | "webm";

// ─── 3. Constantes du domaine ───
export const IMAGE_KINDS = ["jpeg", "png", "webp", "avif", "tiff", "bmp", "gif", "heic"] as const;
/** Formats d'image que sharp sait décoder. */
export const NODE_IMAGE_KINDS = ["jpeg", "png", "webp", "avif", "tiff", "gif"] as const;
/** Formats d'image que tous les navigateurs savent décoder. Les autres dépendent du navigateur. */
export const BROWSER_IMAGE_KINDS = ["jpeg", "png", "webp", "bmp", "gif"] as const;
export const VIDEO_KINDS = ["mp4", "mov", "webm", "mkv"] as const;
export const REFUSED_KINDS = ["svg", "avi"] as const;

export const DEFAULT_VIDEO_OUTPUT: VideoOutput = "mp4";
