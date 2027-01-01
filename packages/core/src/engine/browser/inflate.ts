// Décompression du profil de couleur d'un PNG.
//
// Sections : 1. Imports (aucun ici) · 2. Fonction exportée

// ─── 2. Fonction exportée ───
/** Un profil fait quelques Ko. Au-delà, le fichier est piégé. */
const MAX_PROFILE_BYTES = 4_000_000;

/** `null` si les données sont abîmées ou trop grosses une fois décompressées. */
export async function inflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array | null> {
  try {
    const reader = new Blob([data])
      .stream()
      .pipeThrough(new DecompressionStream("deflate"))
      .getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      size += next.value.length;
      if (size > MAX_PROFILE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(next.value);
    }
    const output = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      output.set(chunk, offset);
      offset += chunk.length;
    }
    return output;
  } catch {
    return null;
  }
}
