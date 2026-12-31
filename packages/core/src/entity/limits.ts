// Limites communes à tous les outils.
//
// Sections : 1. Imports (aucun ici) · 2. Types sûrs (aucun ici) · 3. Constantes du domaine

// ─── 3. Constantes du domaine ───
/** Fichiers déposés à la fois sur le site. */
export const MAX_FILES = 50;

/** Taille d'image acceptée dans le navigateur, en mégapixels. */
export const MAX_BROWSER_MEGAPIXELS = 50;

/** En dessous de l'une de ces valeurs, un média détecté par l'extension est masqué. */
export const MIN_DETECTED_SECONDS = 5;
export const MIN_DETECTED_BYTES = 300_000;
