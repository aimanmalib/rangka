import type { TeksGrid } from "./GridSlot";

/** The part of a next-intl translator the grid uses. Server (`getTranslations`) and client (`useTranslations`) both fit. */
export type Terjemah = (kunci: string, nilai?: Record<string, string | number>) => string;

/** Texts of the slot grid, read from the message files. One place, so the server and the client grid say the same. */
export function teksGrid(t: Terjemah): TeksGrid {
  return {
    kapsyen: t("tempah.grid.label"),
    masa: t("tempah.grid.masa"),
    labelSkrol: t("tempah.grid.skrol"),
    petunjukSkrol: t("tempah.grid.petunjuk"),
    kosong: t("tempah.slot.kosong"),
    ditempah: t("tempah.slot.ditempah"),
    tidakBoleh: t("tempah.slot.tidakBoleh"),
    menunggu: t("status.menunggu"),
    sambungan: (tajuk) => t("tempah.slot.sambungan", { tajuk }),
  };
}
