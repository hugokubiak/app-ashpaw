// Accès au corpus de test.
import { readFileSync } from "node:fs";

export type Fixture = Readonly<
  Record<"file" | "kind" | "origin" | "license", string> & {
    tests: readonly string[];
    author?: string;
    source?: string;
    changes?: string;
  }
>;

export const FIXTURES_DIR = new URL("./fixtures/", import.meta.url);

export const { files: FIXTURES } = JSON.parse(
  readFileSync(new URL("index.json", FIXTURES_DIR), "utf8"),
) as { files: readonly Fixture[] };

export const readFixture = (file: string): Uint8Array<ArrayBuffer> =>
  new Uint8Array(readFileSync(new URL(file, FIXTURES_DIR)));
