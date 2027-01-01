import { describe, expect, test } from "vitest";
import {
  applyTrial,
  changeMode,
  createJob,
  finishJob,
  isOutdated,
  restartJob,
} from "../../../../src/features/queue/job";
import { err, ok, type CompressedImage } from "@ashpaw/core";

const file = { id: "1", name: "photo.png", size: 100 };
const waiting = createJob({ ...file, kind: ok("png") }, "balanced");
const image: CompressedImage = {
  kept: "result",
  bytes: new Uint8Array(40),
  before: { width: 20, height: 10, frames: 1, size: 100 },
  after: { width: 10, height: 5, frames: 1, size: 40 },
  removedMetadata: ["location"],
};

describe("createJob", () => {
  test("une image attend son tour", () => {
    expect(waiting).toMatchObject({ format: "png", output: "webp", status: { kind: "waiting" } });
  });

  test("un format refusé, une vidéo ou un fichier inconnu échouent tout de suite", () => {
    expect(createJob({ ...file, kind: ok("svg") }, "balanced").status).toEqual({
      kind: "failed",
      error: { kind: "refused-format", format: "svg" },
    });
    expect(createJob({ ...file, kind: ok("mov") }, "balanced")).toMatchObject({
      output: "mp4",
      status: { kind: "failed", error: { kind: "no-decoder", format: "mov" } },
    });
    expect(createJob({ ...file, kind: err({ kind: "unknown-format" }) }, "balanced")).toMatchObject(
      {
        format: null,
        status: { kind: "failed", error: { kind: "unknown-format" } },
      },
    );
  });
});

test("finishJob garde les faits du résultat, pas ses octets", () => {
  const finished = finishJob(waiting, ok(image));
  expect(finished.status).toMatchObject({
    kind: "finished",
    outcome: { kept: "result", size: 40, removedMetadata: ["location"] },
  });
  expect(JSON.stringify(finished)).not.toContain("bytes");
  expect(finishJob(waiting, err({ kind: "unreadable" })).status.kind).toBe("failed");
});

test("changer de mode ne touche que les fichiers en attente", () => {
  const finished = finishJob(waiting, ok(image));
  expect(changeMode(waiting, "quality").mode).toBe("quality");
  expect(changeMode(finished, "quality")).toEqual(finished);
  expect(isOutdated(finished, "quality")).toBe(true);
  expect(isOutdated(finished, "balanced")).toBe(false);
  expect(isOutdated(waiting, "quality")).toBe(false);
  expect(restartJob(finished, "quality")).toMatchObject({
    mode: "quality",
    status: { kind: "waiting" },
  });
});

test("un mode choisi pour un seul fichier n'est pas signalé, jusqu'au prochain changement", () => {
  const finished = finishJob(waiting, ok(image));
  if (finished.status.kind !== "finished") throw new Error("pas de résultat");
  const tried = applyTrial(finished, "performance", { ...finished.status.outcome, size: 20 });
  expect(tried).toMatchObject({ mode: "performance", status: { outcome: { size: 20 } } });
  expect(isOutdated(tried, "balanced")).toBe(false);
  expect(isOutdated(changeMode(tried, "quality"), "quality")).toBe(true);
});
