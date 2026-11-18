import { GarisUkur } from "@rangka/ui/kerangka";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import { rentangTempatan } from "@/domain/senarai";
import { routing } from "@/i18n/routing";
import TabOrg from "@/kerangka/TabOrg";
import BahagianSenarai from "@/komponen/BahagianSenarai";
import BarisTempahan, { idRingkasBaris } from "@/komponen/BarisTempahan";
import PenyediaNotis from "@/komponen/PenyediaNotis";
import TindakanBaris, { type Aksi } from "@/komponen/TindakanBaris";
import { tetapanBorang, tetapanSenarai } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { type BarisKelulusan, senaraiKelulusan } from "@/servis/tempahanKelulusan";
import a from "../../../aplikasi.module.css";
import { ubahStatusTindakan } from "../status/tindakan";
import s from "../tolak.module.css";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

/** Approval screen (R9): requests to approve or reject, and approved bookings that can still be cancelled. Pentadbir only (R10). */
export default async function Kelulusan({ params }: Props) {
  const sekarang = new Date(); // the only clock read of the request
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;
  const { organisasi: org, tetapan, peranan, pengguna } = konteks;
  const kebenaran = kebenaranUntuk(peranan);
  const t = await getTranslations("tempah.kelulusan");

  const tab = (
    <TabOrg
      slug={slug}
      semasa="kelulusan"
      kebenaran={kebenaran}
      organisasiId={org.id}
      aktorId={pengguna.id}
      sekarang={sekarang}
    />
  );

  if (!kebenaran.urusSemua) {
    // No query runs for this role (the service would throw anyway).
    return (
      <main className={a.lajur}>
        {tab}
        <GarisUkur label={t("garis")} />
        <h1 id="tajuk-tiada-akses" className={a.tajuk}>
          {t("tiadaAkses.tajuk")}
        </h1>
        <div className={s.panel} role="alert" aria-labelledby="tajuk-tiada-akses">
          <p className={s.teks}>{t("tiadaAkses.teks")}</p>
        </div>
      </main>
    );
  }

  const db = await dapatDb();
  const { menunggu, akanDatang } = await senaraiKelulusan(db, {
    organisasiId: org.id,
    aktorId: pengguna.id,
    sekarang,
    had: tetapanSenarai.hadKelulusan,
  });

  const lajur = (b: BarisKelulusan, aksi: readonly Aksi[]) => {
    const r = rentangTempatan(locale, tetapan.zonMasa, b.mula, b.tamat);
    return (
      <BarisTempahan
        key={b.id}
        id={b.id}
        sumber={locale === "en" ? b.nama_en : b.nama_ms}
        tarikh={r.tarikh}
        masaMula={r.masaMula}
        masaTamat={r.masaTamat}
        tajuk={b.tajuk}
        catatan={b.catatan}
        penempah={b.penempah}
      >
        <TindakanBaris
          slug={slug}
          id={b.id}
          aksi={aksi}
          idRingkas={idRingkasBaris(b.id)}
          panjangSebabMaks={tetapanBorang.panjangSebabMaks}
          ubah={ubahStatusTindakan}
        />
      </BarisTempahan>
    );
  };

  return (
    <main className={a.lajur}>
      {tab}
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{t("tajuk")}</h1>
      <PenyediaNotis>
        <BahagianSenarai
          id="kelulusan-menunggu"
          tajuk={t("menunggu")}
          bil={menunggu.length}
          kosong={t("kosongMenunggu")}
        >
          {menunggu.map((b) => lajur(b, ["lulus", "tolak"]))}
        </BahagianSenarai>
        <BahagianSenarai
          id="kelulusan-akan-datang"
          tajuk={t("akanDatang")}
          bil={akanDatang.length}
          kosong={t("kosongAkanDatang")}
        >
          {akanDatang.map((b) => lajur(b, ["batal"]))}
        </BahagianSenarai>
      </PenyediaNotis>
    </main>
  );
}
