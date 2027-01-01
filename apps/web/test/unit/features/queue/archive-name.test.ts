import { expect, test } from "vitest";
import { archiveName } from "../../../../src/features/queue/archive-name";

test("l'archive porte la date du jour", () => {
  expect(archiveName(new Date(2027, 0, 5, 23, 59))).toBe("ashpaw-2027-01-05.zip");
});
