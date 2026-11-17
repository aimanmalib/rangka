// Pautan.tsx — adapts the next-intl Link to the KomponenPautan type of packages/ui.
// next-intl types `locale` as a union of the app locales; the shell passes a plain string.

import { isLokaliti } from "@rangka/teras";
import type { KomponenPautan } from "@rangka/ui/kerangka";
import { Link } from "@/i18n/navigation";

const Pautan: KomponenPautan = ({ locale, ...sisa }) => (
  <Link {...sisa} locale={locale !== undefined && isLokaliti(locale) ? locale : undefined} />
);

export default Pautan;
