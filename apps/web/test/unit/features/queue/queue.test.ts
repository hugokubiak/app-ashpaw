import { MAX_FILES } from "../../../../src/features/queue/limits";
import { err, ok, type CompressedImage, type FileReject, type Result } from "@ashpaw/core";
import { downloadFile } from "../../../../src/features/queue/downloads.service";
import {
  addFiles,
  answerAnimations,
  clearAll,
  recompressAll,
  removeFile,
} from "../../../../src/features/queue/files.service";
import { openComparison } from "../../../../src/features/queue/queue-runner.service";
import {
  useAnimationNames,
  useComparison,
  useOutdatedCount,
  useQueueView,
} from "../../../../src/features/queue/queue.store";
import { chooseTrial, closeComparison } from "../../../../src/features/queue/trials.service";
import {
  chooseMode,
  resetAll,
  setDefaultMode,
  useMode,
} from "../../../../src/features/settings/mode.store";
import { readPreferences } from "../../../../src/features/settings/preferences.store";
import { changeSettings } from "../../../../src/features/settings/settings.store";
import { useToasts } from "../../../../src/features/toasts/toast.store";
import { act, renderHook, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, test, vi } from "vitest";
import * as engine from "../../../../src/shared/platform/engine";

type Answer = Result<CompressedImage, FileReject>;

vi.mock(import("../../../../src/shared/platform/engine"), async (importOriginal) => ({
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
        readFileSync(join(import.meta.dirname, "../../../../../../test/corpus/files/animated.gif")),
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

let lastUrl = 0;

beforeEach(async () => {
  // jsdom ne sait pas créer ces adresses.
  URL.createObjectURL = () => {
    lastUrl += 1;
    return `blob:${String(lastUrl)}`;
  };
  URL.revokeObjectURL = () => undefined;
  vi.mocked(engine.compressImage).mockReset().mockResolvedValue(lighter());
  act(() => {
    clearAll();
    resetAll();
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

describe("trop de fichiers", () => {
  test("les fichiers en trop ne sont jamais lus", async () => {
    holdEngine();
    const view = queue();
    const reads = [vi.spyOn(Blob.prototype, "slice"), vi.spyOn(Blob.prototype, "arrayBuffer")];
    const files = Array.from({ length: 500 }, (_, i) => animatedGif(`${String(i)}.gif`));
    changeSettings({ animations: "always" });
    await act(() => addFiles(files));
    const touched = new Set<unknown>(reads.flatMap(({ mock }) => mock.contexts));
    expect(files.filter((file) => touched.has(file))).toEqual(files.slice(0, MAX_FILES));
    expect(view.current.totalCount).toBe(MAX_FILES);
  });

  test("deux dépôts en même temps ne dépassent pas la limite ensemble", async () => {
    holdEngine();
    const view = queue();
    const toasts = renderHook(() => useToasts()).result;
    const before = toasts.current.length;
    const drop = (name: string) =>
      addFiles(Array.from({ length: 30 }, (_, i) => png(`${name}${String(i)}.png`)));
    await act(() => Promise.all([drop("a"), drop("b")]));
    expect(view.current.totalCount).toBe(MAX_FILES);
    expect(toasts.current).toHaveLength(before + 1);
    // La place réservée est rendue : la file se vide et se remplit de nouveau.
    act(clearAll);
    await act(() => drop("c"));
    expect(view.current.totalCount).toBe(30);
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

describe("comparaison", () => {
  test("essaie les autres modes après la file, et n'en change qu'un fichier", async () => {
    const calls = holdEngine();
    const view = queue();
    await act(() => addFiles([png("a.png"), png("b.png")]));
    await waitFor(() => {
      expect(calls).toHaveLength(1);
    });
    const id = view.current.files[0]?.id ?? "";
    const comparison = renderHook(() => useComparison(id)).result;
    const outdated = renderHook(() => useOutdatedCount()).result;
    expect(comparison.current).toBeNull();
    act(() => {
      openComparison(id);
      calls[0]?.answer(lighter());
    });
    await waitFor(() => {
      expect(calls).toHaveLength(2);
    });
    act(() => {
      calls[1]?.answer(lighter());
    });
    await waitFor(() => {
      expect(calls.map(({ mode }) => mode)).toEqual(["balanced", "balanced", "quality"]);
    });
    act(() => {
      calls[2]?.answer(lighter(8));
    });
    await waitFor(() => {
      expect(calls).toHaveLength(4);
    });
    act(() => {
      calls[3]?.fail(new Error("mémoire pleine"));
    });
    await waitFor(() => {
      expect(comparison.current?.view.choices.map(({ status }) => status)).toEqual([
        "ready",
        "current",
        "failed",
      ]);
    });

    const before = comparison.current?.preview;
    act(() => {
      chooseTrial(id, "quality");
    });
    expect(comparison.current?.view.choices.map(({ status }) => status)).toEqual([
      "current",
      "ready",
      "failed",
    ]);
    expect(comparison.current?.preview.after).not.toBe(before?.after);
    expect(view.current.files.map(({ mode }) => mode)).toEqual(["quality", "balanced"]);
    // Ce choix est volontaire : aucune proposition de recompresser.
    expect(outdated.current).toBe(0);
    act(closeComparison);
  });

  test("retirer le fichier ferme sa comparaison et libère ses images", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const view = queue();
    await act(() => addFiles([png("a.png")]));
    const id = view.current.files[0]?.id ?? "";
    const comparison = renderHook(() => useComparison(id)).result;
    await waitFor(() => {
      expect(comparison.current).not.toBeNull();
    });
    const preview = comparison.current?.preview;
    act(() => {
      removeFile(id);
    });
    expect(comparison.current).toBeNull();
    expect(revoke.mock.calls.flat()).toEqual([preview?.before, preview?.after]);
  });
});

describe("réglages", () => {
  test("les GIF animés peuvent passer sans question", async () => {
    const view = queue();
    changeSettings({ animations: "always" });
    await act(() => addFiles([animatedGif("chat.gif")]));
    await waitFor(() => {
      expect(statuses(view)).toEqual(["chat.gif done"]);
    });
  });

  test("garder l'original est transmis au moteur", async () => {
    await act(() => addFiles([png("a.png")]));
    changeSettings({ keepLighterOriginal: false });
    await act(() => addFiles([png("b.png")]));
    await waitFor(() => {
      expect(vi.mocked(engine.compressImage).mock.calls.map(([, , options]) => options)).toEqual([
        { keepLighterOriginal: true },
        { keepLighterOriginal: false },
      ]);
    });
  });

  test("le dernier mode choisi est gardé, un nouveau mode par défaut le remplace", () => {
    const mode = renderHook(() => useMode()).result;
    act(() => {
      chooseMode("quality");
    });
    expect(readPreferences().mode).toBe("quality");
    act(() => {
      setDefaultMode("performance");
    });
    expect(mode.current).toBe("performance");
    expect(readPreferences().mode).toBeNull();
    act(resetAll);
    expect(mode.current).toBe("balanced");
  });
});

test("télécharger donne le bon nom, puis libère l'adresse", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  const createUrl = vi.spyOn(URL, "createObjectURL");
  const revokeUrl = vi.spyOn(URL, "revokeObjectURL");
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
  expect(createUrl.mock.lastCall?.[0]).toMatchObject({ type: "image/webp", size: 4 });
  const url: unknown = createUrl.mock.results.at(-1)?.value;
  expect(revokeUrl).not.toHaveBeenCalledWith(url);
  vi.runAllTimers();
  expect(revokeUrl).toHaveBeenCalledWith(url);
  vi.useRealTimers();
});
