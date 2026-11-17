import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { pengepalaLaman } from "./src/lib/konfigLaman";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@rangka/aplikasi", "@rangka/teras", "@rangka/ui"],
  output: "standalone",
  // Akar monorepo supaya standalone menjejak pakej workspace.
  // Monorepo root so standalone tracing includes workspace packages.
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  poweredByHeader: false,
  async headers() {
    return pengepalaLaman();
  },
};

export default withNextIntl(nextConfig);
