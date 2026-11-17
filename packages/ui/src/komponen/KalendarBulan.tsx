// KalendarBulan.tsx — month grid for picking a day. Text comes from props and Intl; no router import.
// aria-current="date" sits on the picked cell (KomponenPautan only allows aria-current="page").

import type { KomponenPautan } from "../kerangka/jenis";
import { gridBulan, type HariMula, namaHari, tajukBulan } from "./kalendar";
import s from "./kalendar.module.css";
import sembunyi from "./tersembunyi.module.css";

interface Props {
  locale: string;
  tahun: number;
  /** 1–12 */
  bulan: number;
  hariMula: HariMula;
  /** Picked day, YYYY-MM-DD */
  pilihan?: string;
  /** Today, YYYY-MM-DD */
  hariIni?: string;
  /** Makes each day a link. */
  hrefUntuk?: (tarikh: string) => string;
  /** App link component; a plain <a> when omitted. */
  Pautan?: KomponenPautan;
  /** Screen-reader suffix for the picked day. */
  labelPilihan?: string;
  /** Screen-reader suffix for today. */
  labelHariIni?: string;
}

const PautanLalai: KomponenPautan = ({ locale: _locale, ...sisa }) => <a {...sisa} />;

export default function KalendarBulan({
  locale,
  tahun,
  bulan,
  hariMula,
  pilihan,
  hariIni,
  hrefUntuk,
  Pautan = PautanLalai,
  labelPilihan,
  labelHariIni,
}: Props) {
  const minggu = gridBulan(tahun, bulan, hariMula);
  const singkat = namaHari(locale, hariMula, "short");
  const sempit = namaHari(locale, hariMula, "narrow");

  return (
    <table className={s.kalendar}>
      <caption className={s.tajuk}>{tajukBulan(locale, tahun, bulan)}</caption>
      <thead>
        <tr>
          {singkat.map((nama, i) => (
            <th key={nama} scope="col" abbr={nama} className={s.namaHari}>
              {sempit[i]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {minggu.map((baris) => (
          <tr key={baris[0]?.tarikh}>
            {baris.map((h) => {
              const dipilih = h.tarikh === pilihan;
              const ini = h.tarikh === hariIni;
              const kelas = [s.sel, dipilih ? s.pilih : "", ini ? s.ini : "", h.dalamBulan ? "" : s.luar]
                .filter(Boolean)
                .join(" ");
              const isi = (
                <>
                  {Number(h.tarikh.slice(8))}
                  {dipilih && labelPilihan !== undefined && (
                    <span className={sembunyi.tersembunyi}> {labelPilihan}</span>
                  )}
                  {ini && labelHariIni !== undefined && <span className={sembunyi.tersembunyi}> {labelHariIni}</span>}
                </>
              );
              return (
                <td key={h.tarikh} className={kelas} aria-current={dipilih ? "date" : undefined}>
                  {hrefUntuk === undefined ? (
                    <span className={s.hari}>{isi}</span>
                  ) : (
                    <Pautan href={hrefUntuk(h.tarikh)} className={s.hari}>
                      {isi}
                    </Pautan>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
