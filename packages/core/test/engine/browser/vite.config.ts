import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Sert le banc d'essai du moteur aux tests Playwright.
export default defineConfig({
  root: fileURLToPath(new URL("../../..", import.meta.url)),
  server: { port: 5310, strictPort: true, hmr: false },
  // Chaque codec charge son fichier .wasm à côté de lui : Vite ne doit pas les regrouper.
  optimizeDeps: { exclude: ["@jsquash/jpeg", "@jsquash/png", "@jsquash/webp"] },
  worker: { format: "es" },
});
