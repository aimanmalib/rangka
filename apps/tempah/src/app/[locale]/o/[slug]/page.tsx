import { tarikhDiZon } from "@rangka/teras";
import { bacaTetapan, organisasiIkutSlug } from "@rangka/teras/pelayan";
import { BarRangka, GarisUkur, KerangkaAplikasi } from "@rangka/ui/kerangka";
import { KeadaanKosong, KeadaanRalat } from "@rangka/ui/komponen";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import {
  binaGrid,
  jenisDipilih,
  pautanHari,
  satuNilai,
  senaraiTarikh,
  tarikhDipilih,
  tarikhPanjang,
  tarikhRingkas,
} from "@/domain/paparan";
import { janaSlot } from "@/domain/slot";
import { routing } from "@/i18n/routing";
import TogolBahasaApp from "@/kerangka/TogolBahasaApp";
import GridSlot from "@/komponen/GridSlot";
import JaluTarikh from "@/komponen/JaluTarikh";
import TapisJenis from "@/komponen/TapisJenis";
import { dapatDb } from "@/lib/pelayan";
import { senaraiSumber } from "@/servis/sumber";
import { senaraiTempahanHari } from "@/servis/tempahanBaca";
import { bacaTetapanTempah } from "@/servis/tetapan";
import a from "../../aplikasi.module.css";
import h from "./halaman.module.css";

type Param = string | string[] | undefined;
interface Props {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, Param>>;
}

/** Day grid of one organisation (R4, R5, R8). Read only: no session yet, so it shows no booker (decision 3). */
export default async function PaparanHari({ params, searchParams }: Props) {
  const sekarang = new Date(); // the only clock read of the request
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const q = await searchParams;

  const db = await dapatDb();
  const org = await organisasiIkutSlug(db, slug);
  if (org === null) notFound();

  const [tetapan, tempah, t] = await Promise.all([
    bacaTetapan(db, org.id),
    bacaTetapanTempah(db, org.id),
    getTranslations(),
  ]);
  const hariIni = tarikhDiZon(sekarang, tetapan.zonMasa);
  const tarikh = tarikhDipilih(q.tarikh, hariIni, tempah.hariKeHadapan);
  const jenis = jenisDipilih(q.jenis, tempah.jenisSumber);

  const sumberJenis = await senaraiSumber(db, { organisasiId: org.id, jenis });
  const sumberId = sumberJenis.find((r) => r.id === satuNilai(q.sumber))?.id;
  const sumber = sumberId === undefined ? sumberJenis : sumberJenis.filter((r) => r.id === sumberId);

  const slot = janaSlot({
    tarikh,
    zon: tetapan.zonMasa,
    waktuOperasi: tetapan.waktuOperasi,
    panjangSlotMinit: tempah.panjangSlotMinit,
    hariKeHadapan: tempah.hariKeHadapan,
    sekarang,
  });
  const hari = await senaraiTempahanHari(db, { organisasiId: org.id, tarikh, jenis });

  const pilih = { jenis, sumber: sumberId };
  const item = senaraiTarikh(hariIni, tempah.hariKeHadapan).map((d) => ({
    tarikh: d,
    href: pautanHari(slug, { ...pilih, tarikh: d }),
    ...tarikhRingkas(locale, d),
    hariIni: d === hariIni,
    semasa: d === tarikh,
  }));
  const namaJenis = (j: { label: { ms: string; en: string } }) => (locale === "en" ? j.label.en : j.label.ms);
  const itemJenis = [
    {
      kunci: null,
      label: t("tempah.tapis.semua"),
      href: pautanHari(slug, { tarikh, sumber: sumberId }),
      semasa: jenis === undefined,
    },
    ...tempah.jenisSumber.map((j) => ({
      kunci: j.kunci,
      label: namaJenis(j),
      href: pautanHari(slug, { tarikh, sumber: sumberId, jenis: j.kunci }),
      semasa: j.kunci === jenis,
    })),
  ];

  let isi: ReactNode;
  if (!hari.ok) {
    isi = <KeadaanRalat tajuk={t(hari.ralat)} />;
  } else if (sumber.length === 0) {
    isi = <KeadaanKosong tajuk={t("tempah.grid.tiadaSumber")} teks={t("tempah.grid.tiadaSumberKeterangan")} />;
  } else if (slot.length === 0) {
    isi = <KeadaanKosong tajuk={t("tempah.grid.hariTutup")} teks={t("tempah.grid.hariTutupKeterangan")} />;
  } else {
    isi = (
      <GridSlot
        sumber={sumber.map((r) => ({ id: r.id, nama: locale === "en" ? r.nama_en : r.nama_ms }))}
        baris={binaGrid(
          slot,
          sumber.map((r) => r.id),
          hari.tempahan,
        )}
        kosong={null}
        teks={{
          kapsyen: t("tempah.grid.label"),
          masa: t("tempah.grid.masa"),
          labelSkrol: t("tempah.grid.skrol"),
          petunjukSkrol: t("tempah.grid.petunjuk"),
          kosong: t("tempah.slot.kosong"),
          ditempah: t("tempah.slot.ditempah"),
          tidakBoleh: t("tempah.slot.tidakBoleh"),
          menunggu: t("status.menunggu"),
          sambungan: (tajuk) => t("tempah.slot.sambungan", { tajuk }),
        }}
      />
    );
  }

  return (
    <KerangkaAplikasi
      warna={tetapan.warna}
      bar={
        <BarRangka namaOrg={tetapan.nama} logo={tetapan.logo}>
          <TogolBahasaApp />
        </BarRangka>
      }
    >
      <main className={a.lajur}>
        <GarisUkur label={t("tempah.garis")} />
        <h1 className={a.tajuk}>{tarikhPanjang(locale, tarikh)}</h1>
        <div className={h.bahagian}>
          <JaluTarikh label={t("tempah.tarikh.label")} teksHariIni={t("tempah.tarikh.hariIni")} item={item} />
        </div>
        <div className={h.bahagian}>
          <TapisJenis label={t("tempah.tapis.label")} item={itemJenis} />
        </div>
        <div className={h.bahagian}>{isi}</div>
      </main>
    </KerangkaAplikasi>
  );
}
