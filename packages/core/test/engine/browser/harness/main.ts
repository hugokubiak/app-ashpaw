// Page de test : envoie un fichier du corpus au moteur, dans un vrai Worker.
import type { EngineRequest, EngineResponse } from "../../../../src/engine/messages";
import type { CompressedImage, ImageOptions } from "../../../../src/image/image";
import type { FileReject } from "../../../../src/media/reject";
import type { Mode } from "../../../../src/mode/mode";

export type Report =
  | { ok: true; image: Omit<CompressedImage, "bytes">; base64: string; milliseconds: number }
  | { ok: false; error: FileReject };

declare global {
  // Une déclaration globale demande `var`.
  var compress: (file: string, mode: Mode, options?: ImageOptions) => Promise<Report>;
}

const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
let lastId = 0;

const send = (request: EngineRequest): Promise<EngineResponse> =>
  new Promise((resolve, reject) => {
    const listen = ({ data }: MessageEvent<EngineResponse>): void => {
      if (data.id !== request.id) return;
      worker.removeEventListener("message", listen);
      resolve(data);
    };
    worker.addEventListener("message", listen);
    worker.addEventListener("error", (event) => {
      reject(new Error(event.message));
    });
    worker.postMessage(request);
  });

const toBase64 = (bytes: Uint8Array<ArrayBuffer>): Promise<string> =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const url = typeof reader.result === "string" ? reader.result : "";
      resolve(url.slice(url.indexOf(",") + 1));
    });
    reader.readAsDataURL(new Blob([bytes]));
  });

globalThis.compress = async (file, mode, options = {}) => {
  const bytes = new Uint8Array(await (await fetch(`/test/corpus/files/${file}`)).arrayBuffer());
  lastId += 1;
  const start = performance.now();
  const response = await send({ id: lastId, bytes, mode, options });
  const milliseconds = performance.now() - start;
  if ("crash" in response) throw new Error(response.crash);
  if (!response.result.ok) return response.result;
  const { bytes: output, ...image } = response.result.value;
  return { ok: true, image, base64: await toBase64(output), milliseconds };
};
