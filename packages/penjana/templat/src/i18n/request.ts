import { gabungMesej } from "@rangka/aplikasi";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const diminta = await requestLocale;
  const locale = hasLocale(routing.locales, diminta) ? diminta : routing.defaultLocale;
  const [teras, aplikasi] = await Promise.all([
    import(`@rangka/teras/mesej/${locale}.json`),
    import(`../../mesej/${locale}.json`),
  ]);

  return { locale, messages: gabungMesej(teras.default, aplikasi.default) };
});
