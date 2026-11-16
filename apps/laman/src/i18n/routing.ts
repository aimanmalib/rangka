import { lokaliti } from "@rangka/teras";
import { defineRouting } from "next-intl/routing";
import { lokalitiLalaiLaman } from "../lib/konfigLaman";

export const routing = defineRouting({
  locales: lokaliti,
  defaultLocale: lokalitiLalaiLaman(),
  localePrefix: "always",
  // Accept-Language dirunding; jika tiada padanan guna defaultLocale.
  // Accept-Language is negotiated; falls back to defaultLocale.
  localeDetection: true,
});
