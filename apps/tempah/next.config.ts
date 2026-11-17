import path from "node:path";
import { pengepalaHttp } from "@rangka/aplikasi";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { konfig } from "./src/konfig";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@rangka/aplikasi", "@rangka/teras", "@rangka/ui"],
  poweredByHeader: false,
  output: "standalone",
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  headers: async () => pengepalaHttp(konfig),
};

export default withNextIntl(nextConfig);
