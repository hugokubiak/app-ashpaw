// Interdit : une fonction pure du core qui lit le disque.
import { readFileSync } from "node:fs";

export const readPreset = (path: string): string => readFileSync(path, "utf8");
