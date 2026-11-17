// next.ts: pembantu next-intl untuk aplikasi. Bukan sebahagian daripada index.ts supaya next.config.ts tidak menarik next-intl.
// next-intl helpers for apps. Kept out of index.ts so next.config.ts does not pull in next-intl.

import { lokaliti } from "@rangka/teras";
import { defineRouting } from "next-intl/routing";
import type { KonfigAplikasi } from "./konfig";

export function routingAplikasi(k: KonfigAplikasi) {
  return defineRouting({
    locales: lokaliti,
    defaultLocale: k.lokaliti.lalai,
    localePrefix: "always",
    localeDetection: true,
  });
}
