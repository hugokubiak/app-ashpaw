import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Les codecs chargent leur fichier .wasm à côté d'eux : Vite ne doit pas les regrouper.
  optimizeDeps: { exclude: ["@jsquash/jpeg", "@jsquash/png", "@jsquash/webp"] },
  worker: { format: "es" },
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
});
