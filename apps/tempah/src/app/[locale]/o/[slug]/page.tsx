import a from "@rangka/aplikasi/kulit.module.css";
import { satuNilai, tarikhDiZon } from "@rangka/teras";
import { GarisUkur, kelasPautan, PanelTidakTersedia } from "@rangka/ui/kerangka";
import { KeadaanKosong, KeadaanRalat } from "@rangka/ui/komponen";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import {
  binaGrid,
  jenisDipilih,
  pautanHari,
  senaraiTarikh,
  tarikhAwal,
  tarikhPanjang,
  tarikhRingkas,
} from "@/domain/paparan";
import { janaSlot } from "@/domain/slot";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import GridSlot from "@/komponen/GridSlot";
import JaluTarikh from "@/komponen/JaluTarikh";
import PapanTempah from "@/komponen/PapanTempah";
import TapisJenis from "@/komponen/TapisJenis";
import { teksGrid } from "@/komponen/teksGrid";
import { tetapanBorang } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { senaraiSumber } from "@/servis/sumber";
import { senaraiTempahanHari } from "@/servis/tempahanBaca";
import { bacaTetapanTempah } from "@/servis/tetapan";
import { tempahTindakan } from "./tindakan";

type Param = string | string[] | undefined;
interface Props {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, Param>>;
}

/** Day grid of one organisation (R4, R5, R8). Booker names come from the service only for pentadbir and staf (R10). */
export default async function PaparanHari({ params, searchParams }: Props) {
  const sekarang = new Date(); // the only clock read of the request
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const q = await searchParams;

  // The layout redirects or refuses, but it can render at the same time as this page: read nothing unless the member is in.
  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok") return null;
  const { organisasi: org, tetapan, peranan } = konteks;
  const kebenaran = kebenaranUntuk(peranan);

  const db = await dapatDb();
  const [tempah, t] = await Promise.all([bacaTetapanTempah(db, org.id), getTranslations()]);
  const hariIni = tarikhDiZon(sekarang, tetapan.zonMasa);
  const slotHariIni = janaSlot({
    tarikh: hariIni,
    zon: tetapan.zonMasa,
    waktuOperasi: tetapan.waktuOperasi,
    panjangSlotMinit: tempah.panjangSlotMinit,
    hariKeHadapan: tempah.hariKeHadapan,
    sekarang,
  });
  const awal = tarikhAwal(
    q.tarikh,
    hariIni,
    tempah.hariKeHadapan,
    tetapan.waktuOperasi,
    slotHariIni.some((s) => s.boleh),
  );
  const tarikh = awal.tarikh;
  const jenis = jenisDipilih(q.jenis, tempah.jenisSumber);

  const sumberJenis = await senaraiSumber(db, { organisasiId: org.id, aktorId: konteks.pengguna.id, jenis });
  const sumberId = sumberJenis.find((r) => r.id === satuNilai(q.sumber))?.id;
  const sumber = sumberId === undefined ? sumberJenis : sumberJenis.filter((r) => r.id === sumberId);

  // R14: a scanned QR of a sumber that was deactivated shows "not available", not the grid. An unknown id keeps showing all sumber.
  const diminta = satuNilai(q.sumber);
  if (diminta !== undefined && sumberId === undefined) {
    const semua = await senaraiSumber(db, {
      organisasiId: org.id,
      aktorId: konteks.pengguna.id,
      termasukTidakAktif: true,
    });
    if (semua.some((r) => r.id === diminta && !r.aktif)) {
      return (
        <PanelTidakTersedia
          garis={t("tempah.tidakTersedia.garis")}
          tajuk={t("tempah.tidakTersedia.tajuk")}
          teks={t("tempah.tidakTersedia.teks")}
          pautan={
            <Link href={pautanHari(slug, {})} className={kelasPautan}>
              {t("tempah.tidakTersedia.pautan")}
            </Link>
          }
        />
      );
    }
  }

  const slot = janaSlot({
    tarikh,
    zon: tetapan.zonMasa,
    waktuOperasi: tetapan.waktuOperasi,
    panjangSlotMinit: tempah.panjangSlotMinit,
    hariKeHadapan: tempah.hariKeHadapan,
    sekarang,
  });
  const hari = await senaraiTempahanHari(db, { organisasiId: org.id, aktorId: konteks.pengguna.id, tarikh, jenis });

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
    const sumberGrid = sumber.map((r) => ({ id: r.id, nama: locale === "en" ? r.nama_en : r.nama_ms }));
    const barisGrid = binaGrid(
      slot,
      sumber.map((r) => r.id),
      hari.tempahan,
    );
    isi = kebenaran.buatTempahan ? (
      // `key`: another date or filter is another selection.
      <PapanTempah
        key={`${tarikh}|${jenis ?? ""}|${sumberId ?? ""}`}
        slug={slug}
        tarikh={tarikh}
        sumber={sumberGrid}
        baris={barisGrid}
        lihatNama={kebenaran.lihatNama}
        panjangTajukMaks={tetapanBorang.panjangTajukMaks}
        tempah={tempahTindakan}
      />
    ) : (
      <GridSlot
        sumber={sumberGrid}
        baris={barisGrid}
        kosong={null}
        lihatNama={kebenaran.lihatNama}
        teks={teksGrid(t)}
      />
    );
  }

  return (
    <main className={a.lajur}>
      <GarisUkur label={t("tempah.garis")} />
      <h1 className={a.tajuk}>{tarikhPanjang(locale, tarikh)}</h1>
      {awal.dilompat ? (
        <p className={a.teks} role="status">
          {t(awal.sebab === "berlalu" ? "tempah.grid.lompatSlotBerlalu" : "tempah.grid.lompatHariBuka", {
            tarikh: tarikhPanjang(locale, tarikh),
          })}
        </p>
      ) : null}
      <div className={a.bahagian}>
        <JaluTarikh label={t("tempah.tarikh.label")} teksHariIni={t("tempah.tarikh.hariIni")} item={item} />
      </div>
      <div className={a.bahagian}>
        <TapisJenis label={t("tempah.tapis.label")} item={itemJenis} />
      </div>
      <div className={a.bahagian}>{isi}</div>
    </main>
  );
}
