import {
  MAX_FILES,
  err,
  ok,
  type CompressedImage,
  type FileReject,
  type Result,
} from "@ashpaw/core";
import { act, renderHook, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, test, vi } from "vitest";
import * as engine from "../../src/data/api/engine";
import {
  addFiles,
  answerAnimations,
  chooseMode,
  clearAll,
  downloadFile,
  recompressAll,
  removeFile,
  useAnimationNames,
  useOutdatedCount,
  useQueueView,
} from "../../src/data/service/queue.service";
import { useToasts } from "../../src/data/service/toast.service";

type Answer = Result<CompressedImage, FileReject>;

vi.mock(import("../../src/data/api/engine"), async (importOriginal) => ({
  ...(await importOriginal()),
  compressImage: vi.fn<typeof engine.compressImage>(),
  stopEngine: vi.fn<typeof engine.stopEngine>(),
}));

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];
const png = (name: string): File => new File([new Uint8Array(PNG)], name, { type: "image/png" });
const animatedGif = (name: string): File =>
  new File(
    [
      new Uint8Array(
        readFileSync(
          join(import.meta.dirname, "../../../../packages/core/test/fixtures/animated.gif"),
        ),
      ),
    ],
    name,
  );

const lighter = (size = 4): Answer => {
  const facts = { width: 2, height: 1, frames: 1 };
  return ok({
    kept: "result",
    bytes: new Uint8Array(size),
    before: { ...facts, size: PNG.length },
    after: { ...facts, size },
    removedMetadata: [],
  });
};

/** Le moteur répond quand le test le décide. */
function holdEngine() {
  const calls: { mode: string; answer: (result: Answer) => void; fail: (error: Error) => void }[] =
    [];
  vi.mocked(engine.compressImage).mockImplementation(
    (_bytes, mode) =>
      new Promise((resolve, reject) => {
        calls.push({ mode, answer: resolve, fail: reject });
      }),
  );
  vi.mocked(engine.stopEngine).mockImplementation(() => {
    calls.at(-1)?.fail(new engine.EngineStoppedError());
  });
  return calls;
}

const queue = () => renderHook(() => useQueueView()).result;
const statuses = (view: ReturnType<typeof queue>) =>
  view.current.files.map(({ name, status }) => `${name} ${status}`);

beforeEach(async () => {
  vi.mocked(engine.compressImage).mockReset().mockResolvedValue(lighter());
  act(() => {
    clearAll();
    chooseMode("balanced");
  });
  // Laisse la file du test précédent s'arrêter.
  await new Promise((resolve) => setTimeout(resolve));
  vi.mocked(engine.stopEngine).mockReset();
});

describe("ordre de traitement", () => {
  test("un fichier à la fois, dans l'ordre de dépôt", async () => {
    const calls = holdEngine();
    const view = queue();
    await act(() => addFiles([png("a.png"), png("b.png")]));
    await waitFor(() => {
      expect(calls).toHaveLength(1);
    });
    expect(statuses(view)).toEqual(["a.png running", "b.png waiting"]);
    act(() => {
      calls[0]?.answer(lighter());
    });
    await waitFor(() => {
      expect(statuses(view)).toEqual(["a.png done", "b.png running"]);
    });
  });

  test("un fichier en erreur n'arrête pas les autres", async () => {
    vi.mocked(engine.compressImage)
      .mockResolvedValueOnce(err({ kind: "unreadable" }))
      .mockRejectedValueOnce(new Error("mémoire pleine"));
    const view = queue();
    await act(() => addFiles([png("a.png"), png("b.png"), png("c.png")]));
    await waitFor(() => {
      expect(statuses(view)).toEqual(["a.png failed", "b.png failed", "c.png done"]);
    });
    expect(view.current.files.map(({ error }) => error?.kind)).toEqual([
      "unreadable",
      "crashed",
      undefined,
    ]);
  });

  test("un format non pris en charge n'atteint jamais le moteur", async () => {
    const view = queue();
    await act(() => addFiles([new File(["bonjour"], "notes.txt")]));
    expect(statuses(view)).toEqual(["notes.txt unsupported"]);
    expect(engine.compressImage).not.toHaveBeenCalled();
  });

  test("au-delà de la limite, les fichiers en trop sont ignorés avec un message", async () => {
    const view = queue();
    const toasts = renderHook(() => useToasts()).result;
    const files = Array.from({ length: MAX_FILES + 3 }, (_, i) => png(`${String(i)}.png`));
    await act(() => addFiles(files));
    expect(view.current.totalCount).toBe(MAX_FILES);
    expect(toasts.current.at(-1)?.text).toContain(String(MAX_FILES));
  });
});

describe("retirer", () => {
  test("retirer le fichier en cours arrête le moteur, et le suivant démarre", async () => {
    const calls = holdEngine();
    const view = queue();
    await act(() => addFiles([png("a.png"), png("b.png")]));
    await waitFor(() => {
      expect(calls).toHaveLength(1);
    });
    act(() => {
      removeFile(view.current.files[0]?.id ?? "");
    });
    await waitFor(() => {
      expect(statuses(view)).toEqual(["b.png running"]);
    });
    expect(engine.stopEngine).toHaveBeenCalledOnce();
  });

  test("tout effacer vide la file et arrête le moteur", async () => {
    const calls = holdEngine();
    const view = queue();
    await act(() => addFiles([png("a.png"), png("b.png")]));
    await waitFor(() => {
      expect(calls).toHaveLength(1);
    });
    act(clearAll);
    expect(view.current.files).toEqual([]);
    // La file n'est pas bloquée pour autant.
    vi.mocked(engine.compressImage).mockResolvedValue(lighter());
    await act(() => addFiles([png("c.png")]));
    await waitFor(() => {
      expect(statuses(view)).toEqual(["c.png done"]);
    });
  });
});

describe("changer de mode", () => {
  test("rien n'est recompressé sans demande", async () => {
    const view = queue();
    const outdated = renderHook(() => useOutdatedCount()).result;
    await act(() => addFiles([png("a.png")]));
    await waitFor(() => {
      expect(statuses(view)).toEqual(["a.png done"]);
    });
    act(() => {
      chooseMode("quality");
    });
    expect(outdated.current).toBe(1);
    expect(engine.compressImage).toHaveBeenCalledTimes(1);

    act(recompressAll);
    await waitFor(() => {
      expect(view.current.files[0]).toMatchObject({ status: "done", mode: "quality" });
    });
    expect(outdated.current).toBe(0);
    expect(engine.compressImage).toHaveBeenCalledTimes(2);
  });
});

describe("GIF animés", () => {
  test("attendent une réponse, puis sont traités ou retirés", async () => {
    const view = queue();
    const names = renderHook(() => useAnimationNames()).result;
    await act(() => addFiles([animatedGif("chat.gif"), png("a.png")]));
    expect(names.current).toEqual(["chat.gif"]);
    expect(view.current.files.map(({ name }) => name)).toEqual(["a.png"]);
    act(() => {
      answerAnimations(true);
    });
    expect(names.current).toEqual([]);
    await waitFor(() => {
      expect(statuses(view)).toEqual(["a.png done", "chat.gif done"]);
    });

    await act(() => addFiles([animatedGif("chien.gif")]));
    act(() => {
      answerAnimations(false);
    });
    expect(view.current.totalCount).toBe(2);
  });
});

test("télécharger donne le bon nom, puis libère l'adresse", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  const createUrl = vi.fn<(blob: Blob) => string>(() => "blob:test");
  const revokeUrl = vi.fn<(url: string) => void>();
  vi.stubGlobal(
    "URL",
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: revokeUrl }),
  );
  const names: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  const view = queue();
  await act(() => addFiles([png("photo.png")]));
  await act(async () => {
    await vi.waitUntil(() => view.current.files[0]?.status === "done");
  });
  downloadFile(view.current.files[0]?.id ?? "");
  expect(names).toEqual(["photo.webp"]);
  expect(createUrl.mock.calls[0]?.[0]).toMatchObject({ type: "image/webp", size: 4 });
  vi.runAllTimers();
  expect(revokeUrl).toHaveBeenCalledWith("blob:test");
  vi.useRealTimers();
});
