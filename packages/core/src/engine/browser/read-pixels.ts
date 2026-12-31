// Pixels RVBA d'une image décodée par le navigateur.
//
// Sections : 1. Imports · 2. Fonction exportée · 3. Fonctions privées

// ─── 1. Imports ───
import type { ImageKind } from "../../entity/media.js";

// ─── 2. Fonction exportée ───
/** `null` si le navigateur ne donne aucun moyen de lire les pixels. */
export function readPixels(
  bitmap: ImageBitmap,
  format: ImageKind,
): Uint8ClampedArray<ArrayBuffer> | null {
  if (typeof OffscreenCanvas === "undefined") return null;
  // Un canvas 2D arrondit les couleurs des pixels transparents. WebGL les rend intactes.
  const canBeTransparent = format !== "jpeg" && format !== "bmp";
  return (canBeTransparent ? readWithWebgl(bitmap) : null) ?? readWithCanvas(bitmap);
}

// ─── 3. Fonctions privées ───
function readWithCanvas(bitmap: ImageBitmap): Uint8ClampedArray<ArrayBuffer> | null {
  const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d", {
    willReadFrequently: true,
  });
  if (context === null) return null;
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
}

function readWithWebgl(bitmap: ImageBitmap): Uint8ClampedArray<ArrayBuffer> | null {
  const { width, height } = bitmap;
  const gl = new OffscreenCanvas(1, 1).getContext("webgl2");
  if (gl === null) return null;
  try {
    if (Math.max(width, height) > Number(gl.getParameter(gl.MAX_TEXTURE_SIZE))) return null;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return gl.getError() === gl.NO_ERROR ? new Uint8ClampedArray(pixels.buffer) : null;
  } finally {
    // Un navigateur limite le nombre de contextes ouverts.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
