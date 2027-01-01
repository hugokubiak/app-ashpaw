// Pont vers le localStorage. Il peut être plein, vide, abîmé, ou interdit en navigation privée.
//
// Sections : Constantes · Fonctions exportées

// ─── Constantes ───
const PREFIX = "ashpaw:";

// ─── Fonctions exportées ───
/** `null` si rien n'est lisible. La forme de la donnée reste à vérifier. */
export function readStored(name: string): unknown {
  try {
    const text = localStorage.getItem(PREFIX + name);
    return text === null ? null : (JSON.parse(text) satisfies unknown);
  } catch {
    return null;
  }
}

/** Sans effet si le navigateur refuse : le site marche, sans se souvenir. */
export function writeStored(name: string, value: object): void {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    // Stockage plein ou interdit.
  }
}
