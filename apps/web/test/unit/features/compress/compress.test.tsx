import { buildQueueView } from "../../../../src/features/queue/view";
import { createJob, finishJob, type FileJob } from "../../../../src/features/queue/job";
import { ok } from "@ashpaw/core";
import { AnimationDialog } from "../../../../src/features/compress/animation-dialog";
import { DropZone } from "../../../../src/features/compress/drop-zone";
import { FileList } from "../../../../src/features/compress/file-list";
import { OutdatedBanner } from "../../../../src/features/compress/outdated-banner";
import { TotalsPanel } from "../../../../src/features/compress/totals-panel";
import { createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, test, vi } from "vitest";

const facts = { width: 2400, height: 1600, frames: 1 };
const waiting = (id: string, name: string, size: number): FileJob =>
  createJob({ id, name, size, kind: ok("png") }, "balanced");
const done = finishJob(
  waiting("1", "photo.png", 10_700_000),
  ok({
    kept: "result",
    bytes: new Uint8Array(),
    before: { ...facts, size: 10_700_000 },
    after: { ...facts, size: 1_300_000 },
    removedMetadata: [],
  }),
);
const failed: FileJob = {
  ...waiting("3", "panorama.png", 21_000_000),
  status: { kind: "failed", error: { kind: "too-large", megapixels: 61, max: 50 } },
};
const running: FileJob = {
  ...waiting("2", "capture.png", 1_900_000),
  status: { kind: "running", progress: null },
};
const queue = buildQueueView([done, running, failed], "fr");

describe("FileList", () => {
  test("chaque état a son texte et son action", () => {
    const onDownload = vi.fn();
    const onRemove = vi.fn();
    render(<FileList queue={queue} onDownload={onDownload} onRemove={onRemove} />, {
      wrapper: MemoryRouter,
    });
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["photo.png"]);
    const [first, second, third] = screen.getAllByRole("listitem");
    if (!first || !second || !third) throw new Error("lignes absentes");

    expect(within(first).getByText("terminé")).toBeDefined();
    expect(within(first).getByText("PNG → WEBP")).toBeDefined();
    expect(first.textContent).toMatch(/10,7\sMo → 1,3\sMo−88\s%/);
    fireEvent.click(within(first).getByRole("button", { name: "télécharger photo.webp" }));
    expect(onDownload).toHaveBeenCalledWith("1");

    expect(within(second).getByRole("progressbar", { name: "capture.png" })).toBeDefined();
    fireEvent.click(within(second).getByRole("button", { name: "annuler capture.png" }));
    expect(onRemove).toHaveBeenCalledWith("2");

    expect(within(third).getByText("erreur")).toBeDefined();
    expect(third.textContent).toContain("image trop grande pour ton appareil");
    fireEvent.click(within(third).getByRole("button", { name: "retirer panorama.png" }));
    expect(onRemove).toHaveBeenLastCalledWith("3");
  });
});

test("TotalsPanel affiche le gain", () => {
  if (queue.total === null) throw new Error("total absent");
  render(<TotalsPanel total={queue.total} towers={queue.towers} />);
  expect(screen.getByText(/9,4\sMo/)).toBeDefined();
  expect(screen.getByText(/−88\s%/)).toBeDefined();
});

describe("DropZone", () => {
  const file = new File(["a"], "a.png");

  test("choisir des fichiers", () => {
    const onFiles = vi.fn();
    render(<DropZone isLarge onFiles={onFiles} />);
    fireEvent.change(screen.getByLabelText("choisir des fichiers"), { target: { files: [file] } });
    expect(onFiles).toHaveBeenCalledWith([file]);
  });

  test("déposer n'importe où sur la page, ou coller", () => {
    const onFiles = vi.fn();
    render(<DropZone isLarge={false} onFiles={onFiles} />);
    const drop = createEvent.drop(document.body, { dataTransfer: { files: [file] } });
    fireEvent(document.body, drop);
    expect(drop.defaultPrevented).toBe(true);
    fireEvent.paste(document.body, { clipboardData: { files: [file] } });
    expect(onFiles.mock.calls).toEqual([[[file]], [[file]]]);
  });

  test("coller du texte ne fait rien", () => {
    const onFiles = vi.fn();
    render(<DropZone isLarge onFiles={onFiles} />);
    fireEvent.paste(document.body, { clipboardData: { files: [] } });
    expect(onFiles).not.toHaveBeenCalled();
  });
});

test("OutdatedBanner nomme le nouveau mode", () => {
  const onRecompress = vi.fn();
  render(<OutdatedBanner count={3} mode="quality" onRecompress={onRecompress} />);
  fireEvent.click(screen.getByRole("button", { name: "recompresser en qualité" }));
  expect(onRecompress).toHaveBeenCalledOnce();
});

test("AnimationDialog rend la réponse", () => {
  // jsdom n'ouvre pas de fenêtre modale.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  const onAnswer = vi.fn();
  render(<AnimationDialog names={["chat.gif"]} onAnswer={onAnswer} />);
  expect(screen.getByText(/chat\.gif est animé/)).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "continuer" }));
  fireEvent.click(screen.getByRole("button", { name: "ne pas les ajouter" }));
  expect(onAnswer.mock.calls).toEqual([[true], [false]]);
});
