import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      "packages/*",
      {
        // Same "@/" alias as apps/laman/tsconfig.json, so tests can import app modules.
        resolve: { alias: { "@": fileURLToPath(new URL("./apps/laman/src", import.meta.url)) } },
        test: {
          name: "laman",
          include: ["apps/laman/src/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "scripts",
          include: ["scripts/**/*.test.mjs"],
        },
      },
    ],
  },
});
