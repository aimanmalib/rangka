import { lokaliti, lokalitiLalai } from "@rangka/teras";
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: lokaliti,
  defaultLocale: lokalitiLalai,
  localePrefix: "always",
});
