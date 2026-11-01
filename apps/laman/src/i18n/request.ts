import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  // Muat mesej teras dari @rangka/teras lalu ganti dengan mesej aplikasi
  // Load core messages from @rangka/teras, then override with app messages
  const [terasMs, lamanMs] = await Promise.all([
    import(`@rangka/teras/mesej/${locale}.json`),
    import(`../../mesej/${locale}.json`),
  ]);

  return {
    locale,
    messages: {
      ...terasMs.default,
      ...lamanMs.default,
    },
  };
});
