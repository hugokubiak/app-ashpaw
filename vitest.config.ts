import { defineConfig } from "vitest/config";

const nodeProject = (name: string, root: string) => ({
  test: { name, root, include: ["test/**/*.test.{ts,mjs}"] },
});

export default defineConfig({
  test: {
    projects: [
      nodeProject("@ashpaw/core", "packages/core"),
      nodeProject("@ashpaw/input", "packages/input"),
      nodeProject("@ashpaw/vite-plugin", "packages/vite-plugin"),
      nodeProject("@ashpaw/cli", "packages/cli"),
      "apps/web/vitest.config.ts",
      nodeProject("repo", "."),
    ],
  },
});
