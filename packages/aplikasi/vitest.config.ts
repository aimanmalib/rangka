import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // next-intl's middleware imports "next/server" without the extension, which plain Node ESM cannot resolve:
    // let vite resolve it (proxy.test.ts).
    server: { deps: { inline: [/next-intl/] } },
  },
});
