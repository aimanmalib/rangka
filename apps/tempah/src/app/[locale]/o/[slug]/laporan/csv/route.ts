// GET /[locale]/o/[slug]/laporan/csv?tempoh=minggu|bulan&tarikh=YYYY-MM-DD — CSV download of the report period (R13).
// Pentadbir only (R10). Anyone else gets 403 with a short plain-text body: no data is read and no audit row is written.

import { tarikhDiZon } from "@rangka/teras";
import { RalatAkses } from "@rangka/teras/pelayan";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { semuaStatus } from "@/db/skema";
import { kebenaran as kebenaranUntuk } from "@/domain/izin";
import { barisCsvLaporan } from "@/domain/laporanCsv";
import { tarikhLaporanDipilih, tempohDipilih } from "@/domain/laporanPaparan";
import { routing } from "@/i18n/routing";
import { tetapanLaporan } from "@/konfig";
import { dapatDb, muatKonteksOrg } from "@/lib/pelayan";
import { eksportLaporan } from "@/servis/laporan";

interface Konteks {
  params: Promise<{ locale: string; slug: string }>;
}

const TEKS_BIASA = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } as const;

/** Slug and ISO dates only, so the header value is plain ASCII whatever the message says. */
const selamatFail = (nama: string): string => nama.replace(/[^A-Za-z0-9._-]/g, "-");

export async function GET(permintaan: Request, { params }: Konteks): Promise<Response> {
  const sekarang = new Date(); // the only clock read of the request
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return new Response(null, { status: 404 });
  const t = await getTranslations({ locale, namespace: "tempah.laporan.csv" });
  const tolak = () => new Response(t("tiadaAkses"), { status: 403, headers: TEKS_BIASA });

  const konteks = await muatKonteksOrg(slug);
  if (konteks.jenis !== "ok" || !kebenaranUntuk(konteks.peranan).lihatLaporan) return tolak();
  const { organisasi: org, tetapan, pengguna } = konteks;

  const q = new URL(permintaan.url).searchParams;
  const { mulaMinggu, tempohLalai } = tetapanLaporan;
  const jenis = tempohDipilih(q.get("tempoh") ?? undefined, tempohLalai);
  const hariIni = tarikhDiZon(sekarang, tetapan.zonMasa);
  const tarikh = tarikhLaporanDipilih(q.get("tarikh") ?? undefined, hariIni, mulaMinggu);

  try {
    const hasil = await eksportLaporan(await dapatDb(), {
      organisasiId: org.id,
      aktorId: pengguna.id,
      jenis,
      tarikh,
      mulaMinggu,
    });
    if (!hasil.ok) return new Response(null, { status: 400, headers: TEKS_BIASA }); // unreachable: date validated above
    const label = await getTranslations({ locale, namespace: "tempah.laporan.csv.lajur" });
    const status = await getTranslations({ locale, namespace: "status" });
    const csv = barisCsvLaporan(hasil.baris, hasil.zonMasa, locale, {
      kepala: [
        label("tarikh"),
        label("mula"),
        label("tamat"),
        label("sumber"),
        label("tajuk"),
        label("status"),
        label("penempah"),
      ],
      status: Object.fromEntries(semuaStatus.map((k) => [k, status(k)])),
    });
    const nama = selamatFail(
      `${t("namaFail", { slug: selamatFail(slug), dari: hasil.tempoh.dari, hingga: hasil.tempoh.hingga })}.csv`,
    );
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${nama}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (ralat) {
    if (ralat instanceof RalatAkses) return tolak();
    throw ralat;
  }
}
