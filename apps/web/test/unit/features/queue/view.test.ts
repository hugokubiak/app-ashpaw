import { describe, expect, test } from "vitest";
import type { FileReject } from "@ashpaw/core";
import type { FileJob, JobOutcome, JobStatus } from "../../../../src/features/queue/job";
import {
  buildComparisonView,
  buildFileView,
  buildQueueView,
} from "../../../../src/features/queue/view";

const plain = (text: string | undefined): string | undefined =>
  text?.replaceAll(/[\u00a0\u202f]/g, " ");

const job = (changes: Partial<FileJob>): FileJob => ({
  id: "1",
  name: "photo.png",
  size: 1_000_000,
  mode: "balanced",
  hasOwnMode: false,
  format: "png",
  output: "webp",
  status: { kind: "waiting" },
  ...changes,
});

const finished = (size: number, changes: Partial<JobOutcome> = {}): JobStatus => ({
  kind: "finished",
  outcome: {
    kept: "result",
    size,
    before: { width: 2400, height: 1600 },
    after: { width: 1920, height: 1280 },
    removedMetadata: ["location"],
    ...changes,
  },
});

const outcomeOf = (status: JobStatus): JobOutcome => {
  if (status.kind !== "finished") throw new Error("pas de résultat");
  return status.outcome;
};

const failed = (error: FileReject): JobStatus => ({ kind: "failed", error });

// La file de la maquette de l'écran Compresser.
const QUEUE: readonly FileJob[] = [
  job({ name: "photo-vacances.png", size: 10_700_000, status: finished(1_300_000) }),
  job({ name: "IMG_2041.jpg", format: "jpeg", size: 2_600_000, status: finished(1_222_000) }),
  job({
    name: "capture-ecran.png",
    size: 1_900_000,
    status: { kind: "running", progress: null },
  }),
  job({
    name: "clip-plage.mov",
    format: "mov",
    output: "mp4",
    size: 182_000_000,
    status: { kind: "running", progress: 0.64 },
  }),
  job({
    name: "logo.webp",
    format: "webp",
    size: 48_000,
    status: finished(48_000, { kept: "original", removedMetadata: [] }),
  }),
  job({
    name: "panorama.jpg",
    format: "jpeg",
    size: 21_000_000,
    status: failed({ kind: "too-large", megapixels: 61, max: 50 }),
  }),
];

describe("la file de la maquette", () => {
  const view = buildQueueView(QUEUE, "fr");

  test.each([
    [0, "done", "PNG → WEBP", "10,7 Mo → 1,3 Mo", "\u221288 %"],
    [1, "done", "JPG → WEBP", "2,6 Mo → 1,2 Mo", "\u221253 %"],
    [2, "running", "PNG → WEBP", "1,9 Mo", undefined],
    [3, "running", "MOV → MP4", "182 Mo", undefined],
    [4, "kept-original", "WEBP", "48 Ko", "0 %"],
    [5, "failed", "JPG", "21 Mo", undefined],
  ])("ligne %i : %s, %s, %s", (index, status, conversion, weight, gain) => {
    const file = view.files[index];
    expect(file).toMatchObject({ status, conversion });
    expect(plain(file?.weight)).toBe(weight);
    expect(plain(file?.result?.weight.gain)).toBe(gain);
  });

  test("les totaux ne comptent que les fichiers qui ont un résultat", () => {
    expect([view.doneCount, view.totalCount]).toEqual([2, 6]);
    expect(plain(view.total?.before)).toBe("13,3 Mo");
    expect(plain(view.total?.after)).toBe("2,6 Mo");
    expect(plain(view.total?.saved)).toBe("10,8 Mo");
    expect(plain(view.total?.gain)).toBe("\u221281 %");
    expect(view.total?.ratio).toBeCloseTo(2_570_000 / 13_348_000);
  });

  test("avancement, erreur et barre de poids", () => {
    expect(view.files[3]?.progress).toBe(0.64);
    expect(view.files[2]?.progress).toBeNull();
    expect(view.files[5]?.error).toEqual({ kind: "too-large", megapixels: 61, max: 50 });
    expect(view.files[0]?.result?.weight.ratio).toBeCloseTo(0.1215, 3);
    expect(view.files[4]?.result?.weight.ratio).toBe(1);
  });

  test("les tours montrent les cinq plus lourds, sans les erreurs", () => {
    expect(view.towers.map(({ name }) => name)).toEqual([
      "photo-vacances.png",
      "IMG_2041.jpg",
      "capture-ecran.png",
      "clip-plage.mov",
      "logo.webp",
    ]);
    expect(view.towers[0]?.before).toBeCloseTo(10.7 / 182);
    expect(view.towers[1]?.after).toBe(0.02);
    expect(view.towers[2]?.after).toBeNull();
    expect(view.towers[3]?.before).toBe(1);
  });

  test("détails de la comparaison", () => {
    expect(view.files[0]?.result).toMatchObject({
      name: "photo-vacances.webp",
      dimensionsBefore: "2400 × 1600",
      dimensionsAfter: "1920 × 1280",
      removedMetadata: ["location"],
    });
  });
});

test("une file vide n'a pas de total", () => {
  expect(buildQueueView([], "fr")).toEqual({
    files: [],
    doneCount: 0,
    totalCount: 0,
    total: null,
    towers: [],
  });
});

test("deux résultats de même nom sont distingués, un original conservé garde le sien", () => {
  const view = buildQueueView(
    [
      job({ name: "a.png", status: finished(10) }),
      job({ name: "a.jpg", format: "jpeg", status: finished(10) }),
      job({ name: "b.jpg", format: "jpeg", status: finished(10, { kept: "original" }) }),
    ],
    "fr",
  );
  expect(view.files.map(({ result }) => result?.name)).toEqual(["a.webp", "a-2.webp", "b.jpg"]);
});

test.each([
  [{ kind: "refused-format", format: "svg" }, "unsupported"],
  [{ kind: "unknown-format" }, "unsupported"],
  [{ kind: "no-decoder", format: "heic" }, "unsupported"],
  [{ kind: "no-encoder", output: "webp" }, "unsupported"],
  [{ kind: "unreadable" }, "failed"],
] satisfies [FileReject, string][])("%j est affiché %s", (error, status) => {
  expect(buildFileView(job({ status: failed(error) }), "fr").status).toBe(status);
});

test("un fichier non reconnu montre l'extension de son nom", () => {
  const status = failed({ kind: "unknown-format" });
  expect(buildFileView(job({ name: "notes.txt", format: null, status }), "fr").conversion).toBe(
    "TXT",
  );
  expect(buildFileView(job({ name: "notes", format: null, status }), "fr").conversion).toBe("?");
});

test("un résultat plus lourd, quand l'utilisateur l'a voulu, ne dépasse pas la barre", () => {
  const { result } = buildFileView(job({ size: 100, status: finished(171) }), "fr");
  expect(plain(result?.weight.gain)).toBe("+71 %");
  expect(result?.weight.ratio).toBe(1);
});

describe("buildComparisonView", () => {
  test("donne les trois modes, et les voisins comparables seulement", () => {
    const view = buildComparisonView(
      QUEUE.map((item, index) => ({ ...item, id: String(index) })),
      "1",
      { quality: { ...outcomeOf(finished(2_000_000)) }, performance: "failed" },
      "fr",
    );
    expect(view).toMatchObject({ position: 2, count: 3, previousId: "0", nextId: "4" });
    expect(view?.choices.map(({ mode, status }) => [mode, status])).toEqual([
      ["quality", "ready"],
      ["balanced", "current"],
      ["performance", "failed"],
    ]);
    expect(plain(view?.choices[0]?.weight ?? undefined)).toBe("2 Mo");
    expect(plain(view?.choices[0]?.gain ?? undefined)).toBe("\u221223 %");
  });

  test("un mode pas encore essayé est en attente", () => {
    const view = buildComparisonView([job({ status: finished(10) })], "1", {}, "fr");
    expect(view?.choices[0]).toEqual({
      mode: "quality",
      status: "pending",
      weight: null,
      gain: null,
    });
    expect(view).toMatchObject({ previousId: null, nextId: null });
  });

  test("un fichier absent ou sans résultat ne se compare pas", () => {
    expect(buildComparisonView([job({})], "1", {}, "fr")).toBeNull();
    expect(buildComparisonView([], "1", {}, "fr")).toBeNull();
  });
});
