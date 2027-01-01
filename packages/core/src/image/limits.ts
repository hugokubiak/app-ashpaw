// Limites communes à tous les outils.
//
// Sections : 1. Imports (aucun ici) · 2. Types sûrs (aucun ici) · 3. Constantes du domaine

// ─── 3. Constantes du domaine ───
/** Taille d'image acceptée dans le navigateur, en mégapixels. */
export const MAX_BROWSER_MEGAPIXELS = 50;

/** Total accepté dans Node, toutes images d'une animation comprises, en mégapixels. */
export const MAX_NODE_MEGAPIXELS = 268;

/** Plus grand côté possible d'un fichier WebP, en pixels. */
export const MAX_WEBP_SIDE = 16_383;
