// KepalaLaporan.tsx — the head of a report page with a week/month period: the measuring line, the h1 and the period
// controls. Server-safe (no hooks, no state, no router). The app passes its own link component, the h1 class and a
// text lookup `teks` (its `getTranslations` for the report namespace); no message lookup here. Every href is built with
// `pautanLaporan`, so both report pages link the same way.

import { type JenisTempoh, jenisTempoh, pautanLaporan, type Tempoh } from "@rangka/teras";
import { GarisUkur } from "../kerangka";
import PemilihTempoh, { type PautanTempoh } from "./PemilihTempoh";

/** The keys of the report namespace this head reads: line label, h1, switch name, previous, next, and each kind. */
export type KunciKepalaLaporan = "garis" | "tajuk" | "tempohLabel" | "sebelum" | "selepas" | JenisTempoh;

interface Props {
  /** Text lookup of the app's report namespace. */
  teks: (kunci: KunciKepalaLaporan) => string;
  /** Class of the h1. Passed in because `@rangka/ui` must not import `@rangka/aplikasi` (which imports it). */
  kelasTajuk?: string;
  Pautan: PautanTempoh;
  slug: string;
  tempoh: {
    /** Current kind of period. */
    jenis: JenisTempoh;
    /** Local date (YYYY-MM-DD) the kind switch keeps. */
    tarikh: string;
    /** `null` at the end of the allowed range: no link. */
    sebelum: Tempoh | null;
    selepas: Tempoh | null;
    /** The period as text. */
    teks: string;
  };
}

export default function KepalaLaporan({ teks, kelasTajuk, Pautan, slug, tempoh }: Props) {
  const { jenis, tarikh, sebelum, selepas } = tempoh;
  return (
    <>
      <GarisUkur label={teks("garis")} />
      <h1 className={kelasTajuk} data-rangka="laporan">
        {teks("tajuk")}
      </h1>

      <PemilihTempoh
        Pautan={Pautan}
        labelNav={teks("tempohLabel")}
        pilihan={jenisTempoh.map((k) => ({ kunci: k, label: teks(k), href: pautanLaporan(slug, k, tarikh) }))}
        semasa={jenis}
        sebelum={{ label: teks("sebelum"), href: sebelum === null ? null : pautanLaporan(slug, jenis, sebelum.dari) }}
        selepas={{ label: teks("selepas"), href: selepas === null ? null : pautanLaporan(slug, jenis, selepas.dari) }}
        teksTempoh={tempoh.teks}
      />
    </>
  );
}
