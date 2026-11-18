import { GarisUkur } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import { routing } from "@/i18n/routing";
import PanelTiadaAkses from "@/kerangka/PanelTiadaAkses";
import TabOrg from "@/kerangka/TabOrg";
import BahagianSenarai from "@/komponen/BahagianSenarai";
import BarisSumber from "@/komponen/BarisSumber";
import BorangPeraturan from "@/komponen/BorangPeraturan";
import BorangSumber from "@/komponen/BorangSumber";
import PenyediaNotis from "@/komponen/PenyediaNotis";
import bahagian from "@/komponen/senarai.module.css";
import { tetapanBorang } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { senaraiSumber } from "@/servis/sumber";
import { bacaTetapanTempah } from "@/servis/tetapan";
import a from "../../../aplikasi.module.css";
import { simpanSumberTindakan, simpanTetapanTindakan, togolSumberTindakan } from "./tindakan";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

/** Booking rules and the sumber list (R3, R2, R12). Pentadbir only (R10): any other role gets a refusal and no data. */
export default async function Tetapan({ params }: Props) {
  const sekarang = new Date(); // the only clock read of the request
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;
  const { organisasi: org, peranan, pengguna } = konteks;
  const kebenaran = kebenaranUntuk(peranan);
  const t = await getTranslations("tempah.tetapan");

  const tab = (
    <TabOrg
      slug={slug}
      semasa="tetapan"
      kebenaran={kebenaran}
      organisasiId={org.id}
      aktorId={pengguna.id}
      sekarang={sekarang}
    />
  );

  if (!kebenaran.urusTetapan) {
    // No query runs for this role (the services would throw anyway).
    return <PanelTiadaAkses tab={tab} garis={t("garis")} tajuk={t("tiadaAkses.tajuk")} teks={t("tiadaAkses.teks")} />;
  }

  const db = await dapatDb();
  const [tetapan, semuaSumber] = await Promise.all([
    bacaTetapanTempah(db, org.id),
    senaraiSumber(db, { organisasiId: org.id, aktorId: pengguna.id, termasukTidakAktif: true }),
  ]);

  const labelJenis = new Map(tetapan.jenisSumber.map((j) => [j.kunci, locale === "en" ? j.label.en : j.label.ms]));
  const pilihanJenis = tetapan.jenisSumber.map((j) => ({ kunci: j.kunci, label: labelJenis.get(j.kunci) ?? j.kunci }));

  return (
    <main className={a.lajur}>
      {tab}
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{t("tajuk")}</h1>
      <PenyediaNotis>
        <section className={bahagian.bahagian} aria-labelledby="tetapan-peraturan">
          <h2 id="tetapan-peraturan" className={bahagian.tajukBahagian}>
            {t("peraturan.tajuk")}
          </h2>
          <BorangPeraturan
            slug={slug}
            awal={tetapan}
            panjangLabelJenisMaks={tetapanBorang.panjangLabelJenisMaks}
            bilJenisMaks={tetapanBorang.bilJenisMaks}
            simpan={simpanTetapanTindakan}
          />
        </section>

        <BahagianSenarai
          id="tetapan-sumber"
          tajuk={t("sumber.tajuk")}
          bil={semuaSumber.length}
          kosong={t("sumber.kosong")}
        >
          {semuaSumber.map((r) => (
            <BarisSumber
              key={r.id}
              slug={slug}
              sumber={{
                id: r.id,
                namaMs: r.nama_ms,
                namaEn: r.nama_en,
                jenis: r.jenis,
                kapasiti: r.kapasiti,
                aktif: r.aktif,
              }}
              labelJenis={labelJenis.get(r.jenis) ?? r.jenis}
              jenis={pilihanJenis}
              simpan={simpanSumberTindakan}
              togol={togolSumberTindakan}
            />
          ))}
        </BahagianSenarai>

        <section className={bahagian.bahagian} aria-labelledby="tetapan-tambah">
          <h2 id="tetapan-tambah" className={bahagian.tajukBahagian}>
            {t("sumber.tambah")}
          </h2>
          <BorangSumber slug={slug} jenis={pilihanJenis} simpan={simpanSumberTindakan} />
        </section>
      </PenyediaNotis>
    </main>
  );
}
