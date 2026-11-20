// GET /[locale]/o/[slug]/laporan/csv?tempoh=minggu|bulan&tarikh=YYYY-MM-DD&baris=sesi|orang|kehadiran — CSV download
// of the attendance report (R13). Pentadbir only (R10): anyone else (non-member, staf, pengguna, unknown organisation)
// gets 403 with a short plain-text body; nothing is read and no audit row is written. The file holds exactly the sesi the
// report page shows for that period. An empty period answers 200 with the header row only.

import { jawabCsv, selamatFail, tolakTeks } from "@rangka/aplikasi";
import { tarikhDiZon, tarikhLaporanDipilih, tempohDipilih } from "@rangka/teras";
import { RalatAkses } from "@rangka/teras/pelayan";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import { barisDipilih, csvLaporanHadir, type JenisBaris, type TeksCsvHadir } from "@/domain/laporanCsv";
import { routing } from "@/i18n/routing";
import { tetapanLaporan } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { eksportLaporanHadir } from "@/servis/laporanEksport";
import { bacaTetapanHadir } from "@/servis/tetapan";

interface Konteks {
  params: Promise<{ locale: string; slug: string }>;
}

/** Message keys (under `hadir.laporan.csv.lajur`) of the header row of each kind, in column order. */
const kunciLajur: Readonly<Record<JenisBaris, readonly string[]>> = {
  sesi: [
    "tarikh",
    "mula",
    "tamat",
    "tajuk",
    "jenis",
    "muktamad",
    "dijangka",
    "hadir",
    "lewat",
    "tidakHadir",
    "tambahan",
    "peratus",
  ],
  orang: ["nama", "sesiDijangka", "sesiHadir", "peratus", "sesiBelumMuktamad"],
  kehadiran: ["tarikh", "mula", "tajuk", "jenis", "nama", "status", "masaDaftar", "peserta", "manual", "muktamad"],
};

export async function GET(permintaan: Request, { params }: Konteks): Promise<Response> {
  const sekarang = Date.now(); // the only clock read of the request
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return new Response(null, { status: 404 });
  const t = await getTranslations({ locale, namespace: "hadir.laporan.csv" });
  const tolak = () => tolakTeks(t("tiadaAkses"));

  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok" || !kebenaranUntuk(konteks.peranan).lihatLaporan) return tolak();
  const { organisasi: org, tetapan, pengguna } = konteks;

  const q = new URL(permintaan.url).searchParams;
  const { mulaMinggu, tempohLalai, hadSesi } = tetapanLaporan;
  const jenis = tempohDipilih(q.get("tempoh") ?? undefined, tempohLalai);
  const hariIni = tarikhDiZon(new Date(sekarang), tetapan.zonMasa);
  const tarikh = tarikhLaporanDipilih(q.get("tarikh") ?? undefined, hariIni, mulaMinggu);
  const baris = barisDipilih(q.get("baris"));

  try {
    const db = await dapatDb();
    const hasil = await eksportLaporanHadir(db, {
      organisasiId: org.id,
      aktorId: pengguna.id,
      jenis,
      tarikh,
      sekarang,
      mulaMinggu,
      hadSesi,
      baris,
    });
    if (!hasil.ok) return tolakTeks("", 400); // unreachable: the date and the first weekday were validated above

    const { jenisSesi } = await bacaTetapanHadir(db, org.id);
    const lajur = await getTranslations({ locale, namespace: "hadir.laporan.csv.lajur" });
    const status = await getTranslations({ locale, namespace: "status.hadir" });
    const peserta = await getTranslations({ locale, namespace: "hadir.laporan.csv.peserta" });
    const belum = await getTranslations({ locale, namespace: "hadir.laporan" });
    const teks: TeksCsvHadir = {
      locale,
      zon: hasil.zonMasa,
      jenisSesi,
      kepala: {
        sesi: kunciLajur.sesi.map((k) => lajur(k)),
        orang: kunciLajur.orang.map((k) => lajur(k)),
        kehadiran: kunciLajur.kehadiran.map((k) => lajur(k)),
      },
      muktamad: t("muktamad"),
      belumMuktamad: belum("belumMuktamad"),
      ya: t("ya"),
      status: { hadir: status("hadir"), lewat: status("lewat"), tidakHadir: status("tidakHadir") },
      peserta: { dijangka: peserta("dijangka"), tambahan: peserta("tambahan") },
    };
    const nama = `${t("namaFail", {
      slug: selamatFail(slug),
      baris,
      dari: hasil.tempoh.dari,
      hingga: hasil.tempoh.hingga,
    })}.csv`;
    return jawabCsv(nama, csvLaporanHadir(hasil.data, teks));
  } catch (ralat) {
    if (ralat instanceof RalatAkses) return tolak();
    throw ralat;
  }
}
