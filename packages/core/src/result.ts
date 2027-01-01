// Résultat d'une opération qui peut échouer de façon attendue.
//
// Sections : 1. Imports (aucun ici) · 2. Type · 3. Fonctions exportées

// ─── 2. Type ───
export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

// ─── 3. Fonctions exportées ───
export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
