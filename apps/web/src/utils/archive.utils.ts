// Archive .zip, construite fichier par fichier.
//
// Sections : 1. Imports (à la demande) · 2. Constantes (aucune ici) · 5. Fonctions de transformation

// ─── 5. Fonctions de transformation ───
export type ArchiveEntry = { readonly name: string; readonly blob: Blob };

/** Les images sont déjà compressées : elles sont rangées telles quelles, donc vite. */
export async function buildArchive(entries: readonly ArchiveEntry[]): Promise<Blob> {
  // Chargé au premier clic seulement.
  const { Zip, ZipPassThrough } = await import("fflate");
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const finished = new Promise<void>((resolve, reject) => {
    const zip = new Zip((error, chunk, isLast) => {
      if (error !== null) {
        reject(error);
        return;
      }
      parts.push(new Uint8Array(chunk));
      if (isLast) resolve();
    });
    const addAll = async (): Promise<void> => {
      for (const { name, blob } of entries) {
        const file = new ZipPassThrough(name);
        zip.add(file);
        file.push(new Uint8Array(await blob.arrayBuffer()), true);
      }
      zip.end();
    };
    addAll().catch(reject);
  });
  await finished;
  return new Blob(parts, { type: "application/zip" });
}
