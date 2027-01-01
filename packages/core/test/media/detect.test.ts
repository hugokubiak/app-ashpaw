import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { SNIFF_LENGTH, countFrames, sniffKind } from "../../src/media/detect";
import { err, ok } from "../../src/result";
import { compressImage } from "../../src/node";
import { FIXTURES, readFixture } from "../../../../test/corpus/corpus";

const text = (value: string): Uint8Array => new TextEncoder().encode(value);
/** Une boîte `ftyp` : taille, type, marque principale, version, marques compatibles. */
const ftyp = (major: string, ...compatible: string[]): Uint8Array => {
  const size = 16 + 4 * compatible.length;
  return new Uint8Array([0, 0, 0, size, ...text(`ftyp${major}\0\0\0\0${compatible.join("")}`)]);
};

describe("sniffKind sur le corpus", () => {
  test.each(FIXTURES.map(({ file, kind }) => [file, kind] as const))("%s : %s", (file, kind) => {
    const expected = kind === "empty" ? err({ kind: "unreadable" }) : ok(kind);
    expect(sniffKind(readFixture(file))).toEqual(expected);
    expect(sniffKind(readFixture(file).subarray(0, SNIFF_LENGTH))).toEqual(expected);
  });
});

describe("sniffKind, cas particuliers", () => {
  test.each([
    ["HEIC de marque générique", ftyp("mif1", "mif1", "heic"), "heic"],
    ["AVIF de marque générique", ftyp("mif1", "mif1", "avif", "miaf"), "avif"],
    ["MOV", ftyp("qt  ", "qt  "), "mov"],
    ["MOV ancien, sans ftyp", new Uint8Array([0, 0, 0, 8, ...text("wide")]), "mov"],
    ["MP4 fragmenté", ftyp("iso5", "iso5", "dash"), "mp4"],
    ["MP4 de marque inconnue mais compatible", ftyp("XAVC", "mp42"), "mp4"],
    ["TIFF gros-boutiste", new Uint8Array([0x4d, 0x4d, 0, 0x2a]), "tiff"],
    ["SVG avec prologue", text('\ufeff<?xml version="1.0"?>\n<!-- a -->\n<svg width="1">'), "svg"],
    ["SVG avec doctype", text('<!DOCTYPE svg PUBLIC "a" "b"><svg>'), "svg"],
  ])("%s", (_name, bytes, kind) => {
    expect(sniffKind(bytes)).toEqual(ok(kind));
  });

  test.each([
    ["texte", text("bonjour")],
    ["texte qui commence comme un BMP", text("BMW, une marque de voitures allemande")],
    ["page HTML qui contient un SVG", text("<html><svg></svg></html>")],
    ["son M4A", ftyp("M4A ", "M4A ", "mp42", "isom")],
    ["son WAV", text("RIFF\0\0\0\0WAVEfmt ")],
    ["un seul octet", new Uint8Array([0xff])],
  ])("inconnu : %s", (_name, bytes) => {
    expect(sniffKind(bytes)).toEqual(err({ kind: "unknown-format" }));
  });
});

describe("countFrames", () => {
  test("compte les images d'une animation", async () => {
    const gif = readFixture("animated.gif");
    expect(countFrames(gif, "gif")).toBe(12);
    expect(countFrames(readFixture("still.gif"), "gif")).toBe(1);
    const webp = await compressImage(gif, "balanced");
    if (!webp.ok) throw new Error(webp.error.kind);
    expect(countFrames(webp.value.bytes, "webp")).toBe(12);
    expect(countFrames(readFixture("already-small.webp"), "webp")).toBe(1);
    expect(countFrames(readFixture("screenshot.png"), "png")).toBe(1);
  });
});

describe("aucune entrée ne fait planter la détection", () => {
  const signatures = FIXTURES.filter(({ kind }) => kind !== "empty").map(({ file }) =>
    readFixture(file).slice(0, 64),
  );

  test("octets au hasard", () => {
    void fc.assert(
      fc.property(fc.uint8Array({ maxLength: 512 }), (bytes) => {
        sniffKind(bytes);
        countFrames(bytes, "gif");
        countFrames(bytes, "webp");
      }),
    );
  });

  test("vraie signature, suite au hasard", () => {
    void fc.assert(
      fc.property(
        fc.constantFrom(...signatures),
        fc.nat(64),
        fc.uint8Array({ maxLength: 512 }),
        (signature, length, noise) => {
          const bytes = new Uint8Array([...signature.subarray(0, length), ...noise]);
          sniffKind(bytes);
          countFrames(bytes, "gif");
          countFrames(bytes, "webp");
        },
      ),
    );
  });

  test("un GIF coupé n'importe où", () => {
    const gif = readFixture("animated.gif");
    void fc.assert(
      fc.property(fc.nat(gif.length), (length) => {
        countFrames(gif.subarray(0, length), "gif");
        countFrames(gif.subarray(0, length), "webp");
      }),
    );
  });
});
