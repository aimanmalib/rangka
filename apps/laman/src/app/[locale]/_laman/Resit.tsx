import peratus from "@rangka/aplikasi/xray/peratus.json" with { type: "json" };
import { useFormatter, useTranslations } from "next-intl";
import angka from "@/lib/angka.json" with { type: "json" };
import { pautanResit } from "@/lib/konfigJuri";
import { konfigLaman, pilihanAngka } from "@/lib/konfigLaman";
import j from "../juri.module.css";

type KunciAngka = keyof typeof angka;
type KunciPeratus = keyof typeof peratus;

const adaAngka = (kunci: string): kunci is KunciAngka => Object.hasOwn(angka, kunci);
const adaPeratus = (kunci: string): kunci is KunciPeratus => Object.hasOwn(peratus, kunci);

// Resit: setiap angka di halaman ini, nilainya dari JSON yang sama, dan fail repo tempat ia dikira.
// Senarai kunci dan laluan ada dalam konfig.json (resit); angka tidak ditaip di sini.
// Receipts: every number on this page, its value from the same JSON, and the repo file it is counted from.
// The key and path list is in konfig.json (resit); no number is typed here.
export default function Resit() {
  const t = useTranslations("laman");
  const format = useFormatter();
  const { pautan, resit } = konfigLaman;

  const baris = resit.map(({ kunci, sumber }) => {
    if (adaAngka(kunci)) {
      return {
        kunci,
        sumber,
        apa: t(`kiro.${kunci}`),
        nilai: format.number(angka[kunci], pilihanAngka(kunci)),
      };
    }
    if (adaPeratus(kunci)) {
      return {
        kunci,
        sumber,
        apa: t("juri.resit.peratus", { aplikasi: t(`aplikasi.${kunci}.nama`) }),
        nilai: format.number(peratus[kunci].peratusRangka / 100, { style: "percent" }),
      };
    }
    throw new Error(`konfig.json: resit key "${kunci}" matches no number on the page`);
  });

  return (
    <>
      <h3 id="tajuk-resit" className={j.tajukKecil}>
        {t("juri.resit.tajuk")}
      </h3>
      <p className={j.teks}>{t("juri.resit.teks")}</p>
      <div className={j.resitKotak}>
        {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
        <table className={j.resit} aria-labelledby="tajuk-resit" role="table">
          {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
          <thead role="rowgroup">
            {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
            <tr role="row">
              {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
              <th scope="col" role="columnheader">
                {t("juri.resit.kolumApa")}
              </th>
              {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
              <th scope="col" role="columnheader" className={j.resitAngka}>
                {t("juri.resit.kolumAngka")}
              </th>
              {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
              <th scope="col" role="columnheader">
                {t("juri.resit.kolumSumber")}
              </th>
            </tr>
          </thead>
          {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
          <tbody role="rowgroup">
            {baris.map((b) => (
              // biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block
              <tr key={b.kunci} data-resit={b.kunci} role="row">
                {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
                <th scope="row" role="rowheader" className={j.resitApa}>
                  {b.apa}
                </th>
                {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
                <td role="cell" className={j.resitAngka} data-angka="">
                  {b.nilai}
                </td>
                {/* biome-ignore lint/a11y/noRedundantRoles: explicit role keeps table semantics in WebKit when rows are display:block */}
                <td role="cell" className={j.resitSumber}>
                  <a href={pautanResit(pautan.repo, b.sumber)} className={j.resitPautan}>
                    {b.sumber}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
