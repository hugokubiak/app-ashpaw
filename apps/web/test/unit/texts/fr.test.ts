import { expect, test } from "vitest";
import { codeToMessage } from "../../../src/texts/fr";

test.each([
  [
    { kind: "too-large", megapixels: 61, max: 50 },
    "image trop grande pour ton appareil (61 Mpx, maximum 50)",
  ],
  [{ kind: "refused-format", format: "svg" }, "déjà vectoriel, rien à gagner"],
  [{ kind: "no-decoder", format: "mov" }, "les vidéos ne sont pas encore prises en charge"],
] as const)("%j", (error, message) => {
  expect(codeToMessage(error)).toBe(message);
});

test("un format illisible est nommé", () => {
  expect(codeToMessage({ kind: "no-decoder", format: "heic" })).toContain("HEIC");
});
