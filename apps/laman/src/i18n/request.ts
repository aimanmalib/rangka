import { gabungMesej } from "@rangka/aplikasi";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  // Muat mesej teras dari @rangka/teras (termasuk "masuk") lalu gabung dengan mesej aplikasi
  // Load core messages from @rangka/teras (including "masuk"), then deep-merge the app messages over them
  const [terasMs, lamanMs] = await Promise.all([
    import(`@rangka/teras/mesej/${locale}.json`),
    import(`../../mesej/${locale}.json`),
  ]);

  return { locale, messages: gabungMesej(terasMs.default, lamanMs.default) };
});
