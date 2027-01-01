import { fileURLToPath } from "node:url";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { updates } from "./build/updates.ts";

const path = (relative: string): string => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  // Les codecs chargent leur fichier .wasm à côté d'eux : Vite ne doit pas les regrouper.
  optimizeDeps: { exclude: ["@jsquash/jpeg", "@jsquash/png", "@jsquash/webp"] },
  worker: { format: "es" },
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    updates({
      // Les parcours Playwright ont leurs propres articles.
      directory: path(process.env["UPDATES_DIR"] ?? "src/content/updates"),
      changelog: path("../../CHANGELOG.md"),
    }),
  ],
});
