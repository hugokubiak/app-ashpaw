// Outils de lecture d'une donnée inconnue.
//
// Sections : 1. Imports (aucun ici) · 2. Constantes (aucune ici) · 4. Fonctions de lecture dérivée

// ─── 4. Fonctions de lecture dérivée ───
export const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null;

/** La valeur si elle fait partie des choix possibles, sinon la valeur de repli. */
export const pick = <T extends string, F>(
  choices: readonly T[],
  value: unknown,
  fallback: F,
): T | F => choices.find((choice) => choice === value) ?? fallback;
