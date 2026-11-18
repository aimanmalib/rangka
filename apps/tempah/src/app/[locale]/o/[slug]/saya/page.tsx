import { GarisUkur } from "@rangka/ui/kerangka";
import { KeadaanKosong } from "@rangka/ui/komponen";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import { bolehBatalBaris, kumpulMasa, pautanOrg, rentangTempatan } from "@/domain/senarai";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import TabOrg from "@/kerangka/TabOrg";
import BahagianSenarai from "@/komponen/BahagianSenarai";
import BarisTempahan, { idRingkasBaris } from "@/komponen/BarisTempahan";
import PenyediaNotis from "@/komponen/PenyediaNotis";
import TindakanBaris from "@/komponen/TindakanBaris";
import { tetapanBorang, tetapanSenarai } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { senaraiTempahanSaya } from "@/servis/tempahanBaca";
import a from "../../../aplikasi.module.css";
import { ubahStatusTindakan } from "../status/tindakan";

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

/** The user's own tempahan with status and rejection reason, upcoming and past (R9). Cancel for a role that may (R10). */
export default async function TempahanSaya({ params }: Props) {
  const sekarang = new Date(); // the only clock read of the request
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // The layout refuses a non-member, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;
  const { organisasi: org, tetapan, peranan, pengguna } = konteks;
  const kebenaran = kebenaranUntuk(peranan);

  const db = await dapatDb();
  const [t, tStatus, baris] = await Promise.all([
    getTranslations("tempah.saya"),
    getTranslations("status"),
    senaraiTempahanSaya(db, {
      organisasiId: org.id,
      aktorId: pengguna.id,
      penggunaId: pengguna.id,
      had: tetapanSenarai.hadTempahanSaya,
    }),
  ]);
  const { akanDatang, lepas } = kumpulMasa(baris, sekarang);

  const lajur = (b: (typeof baris)[number]) => {
    const r = rentangTempatan(locale, tetapan.zonMasa, b.mula, b.tamat);
    const batal = bolehBatalBaris(b, sekarang, kebenaran.batalSendiri);
    return (
      <BarisTempahan
        key={b.id}
        id={b.id}
        sumber={locale === "en" ? b.nama_en : b.nama_ms}
        tarikh={r.tarikh}
        masaMula={r.masaMula}
        masaTamat={r.masaTamat}
        tajuk={b.tajuk}
        status={{ nilai: b.status, label: tStatus(b.status) }}
        sebabTolak={b.status === "ditolak" ? b.sebab_tolak : null}
      >
        {batal && (
          <TindakanBaris
            slug={slug}
            id={b.id}
            aksi={["batal"]}
            idRingkas={idRingkasBaris(b.id)}
            panjangSebabMaks={tetapanBorang.panjangSebabMaks}
            ubah={ubahStatusTindakan}
          />
        )}
      </BarisTempahan>
    );
  };

  return (
    <main className={a.lajur}>
      <TabOrg
        slug={slug}
        semasa="saya"
        kebenaran={kebenaran}
        organisasiId={org.id}
        aktorId={pengguna.id}
        sekarang={sekarang}
      />
      <GarisUkur label={t("garis")} />
      <h1 className={a.tajuk}>{t("tajuk")}</h1>
      {baris.length === 0 ? (
        <KeadaanKosong
          tajuk={t("kosong")}
          teks={t("kosongTeks")}
          tindakan={
            <Link href={pautanOrg(slug)} className={a.pautan}>
              {t("keHari")}
            </Link>
          }
        />
      ) : (
        <PenyediaNotis>
          <BahagianSenarai
            id="saya-akan-datang"
            tajuk={t("akanDatang")}
            bil={akanDatang.length}
            kosong={t("kosongKumpulan")}
          >
            {akanDatang.map(lajur)}
          </BahagianSenarai>
          <BahagianSenarai id="saya-lepas" tajuk={t("lepas")} bil={lepas.length} kosong={t("kosongKumpulan")}>
            {lepas.map(lajur)}
          </BahagianSenarai>
        </PenyediaNotis>
      )}
    </main>
  );
}
