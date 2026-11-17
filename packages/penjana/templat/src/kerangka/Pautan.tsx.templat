import type { KomponenPautan } from "@rangka/ui/kerangka";
import { hasLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

// next-intl menaip `locale` sebagai kesatuan lokaliti, sedangkan kerangka hantar teks biasa.
// next-intl types `locale` as a union of locales, while the shell passes plain text.
const Pautan: KomponenPautan = ({ locale, ...lain }) => {
  const sah = hasLocale(routing.locales, locale) ? locale : undefined;
  return <Link {...lain} locale={sah} />;
};

export default Pautan;
