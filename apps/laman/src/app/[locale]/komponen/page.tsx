// Public showcase of the shared skeleton components (/[locale]/komponen).
// Server component. Demo data is invented; "today" comes from the default time zone, never a fixed date.

import { isLokaliti, tetapanLalai } from "@rangka/teras";
import { GarisUkur } from "@rangka/ui/kerangka";
import {
  Butang,
  Input,
  Jadual,
  KalendarBulan,
  KeadaanKosong,
  KeadaanRalat,
  Medan,
  Memuat,
  Pilih,
} from "@rangka/ui/komponen";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import BarRangkaLaman from "@/kerangka/BarRangkaLaman";
import { tahunBulan, tambahHari, tarikhDiZon, tarikhPendek } from "@/lib/tarikh";
import Bahagian from "./Bahagian";
import s from "./komponen.module.css";

interface Props {
  params: Promise<{ locale: string }>;
}

// "Today" must be computed per request, not frozen at build time.
export const dynamic = "force-dynamic";

const MODUL = "@rangka/ui/komponen";

// Invented demo rows: key, days after today, seats.
const BARIS_DEMO = [
  { kunci: "b1", tambah: 1, kerusi: 32 },
  { kunci: "b2", tambah: 1, kerusi: 24 },
  { kunci: "b3", tambah: 3, kerusi: 80 },
  { kunci: "b4", tambah: 4, kerusi: 28 },
] as const;

const PILIHAN_BILIK = ["sains", "komputer", "dewan"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "komponen" });
  return { title: t("tajukMeta") };
}

export default async function LamanKomponen({ params }: Props) {
  const { locale } = await params;

  if (!isLokaliti(locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "komponen" });
  const tRangka = await getTranslations({ locale, namespace: "rangka" });

  const hariIni = tarikhDiZon(new Date(), tetapanLalai.zonMasa);
  const { tahun, bulan } = tahunBulan(hariIni);
  const nombor = new Intl.NumberFormat(locale);

  const lajur = [
    { kunci: "bilik", label: t("jadual.lajur.bilik") },
    { kunci: "tarikh", label: t("jadual.lajur.tarikh"), tidakBalut: true },
    { kunci: "masa", label: t("jadual.lajur.masa"), tidakBalut: true },
    { kunci: "kerusi", label: t("jadual.lajur.kerusi"), nombor: true },
  ];
  const baris = BARIS_DEMO.map((b) => ({
    kunci: b.kunci,
    sel: {
      bilik: t(`jadual.baris.${b.kunci}.bilik`),
      tarikh: tarikhPendek(locale, tambahHari(hariIni, b.tambah)),
      masa: t(`jadual.baris.${b.kunci}.masa`),
      kerusi: nombor.format(b.kerusi),
    },
  }));

  return (
    <div>
      <BarRangkaLaman namaOrg={tRangka("nama")} logo="" />
      <main className={s.lajur}>
        <GarisUkur label={t("garis")} />
        <h1 className={s.tajuk}>{t("tajuk")}</h1>
        <p className={s.pengenalan}>{t("pengenalan")}</p>

        <Bahagian id="butang" tajuk={t("butang.tajuk")} modul={`${MODUL} · Butang`}>
          <div className={`${s.panel} ${s.baris}`}>
            <Butang jenis="utama">{t("butang.utama")}</Butang>
            <Butang jenis="kedua">{t("butang.kedua")}</Butang>
            <Butang jenis="bahaya">{t("butang.bahaya")}</Butang>
            <Butang sedang labelSedang={t("butang.labelSedang")}>
              {t("butang.sedang")}
            </Butang>
          </div>
        </Bahagian>

        <Bahagian id="borang" tajuk={t("borang.tajuk")} modul={`${MODUL} · Medan, Input, Pilih`}>
          <form className={`${s.panel} ${s.borang}`} noValidate>
            <Medan id="demo-tujuan" label={t("borang.tujuan.label")} petunjuk={t("borang.tujuan.petunjuk")}>
              {(a) => <Input {...a} name="tujuan" autoComplete="off" />}
            </Medan>
            <Medan id="demo-masa" label={t("borang.masa.label")} ralat={t("borang.masa.ralat")}>
              {(a) => <Input {...a} type="time" name="masa" />}
            </Medan>
            <Medan id="demo-bilik" label={t("borang.bilik.label")}>
              {(a) => (
                <Pilih {...a} name="bilik">
                  {PILIHAN_BILIK.map((k) => (
                    <option key={k} value={k}>
                      {t(`borang.bilik.pilihan.${k}`)}
                    </option>
                  ))}
                </Pilih>
              )}
            </Medan>
            <Medan id="demo-kumpulan" label={t("borang.kumpulan.label")} wajib tandaWajib={t("borang.kumpulan.tanda")}>
              {(a) => <Input {...a} name="kumpulan" autoComplete="off" />}
            </Medan>
          </form>
        </Bahagian>

        <Bahagian id="jadual" tajuk={t("jadual.tajuk")} modul={`${MODUL} · Jadual`}>
          <div className={`${s.panel} ${s.susun}`}>
            <Jadual
              kapsyen={t("jadual.kapsyen")}
              lajur={lajur}
              baris={baris}
              kosong={null}
              labelSkrol={t("jadual.labelSkrol")}
              petunjukSkrol={t("jadual.petunjukSkrol")}
            />
            <Jadual
              kapsyen={t("jadual.kapsyenKosong")}
              lajur={lajur}
              baris={[]}
              kosong={<KeadaanKosong tajuk={t("jadual.kosongTajuk")} teks={t("jadual.kosongTeks")} />}
              labelSkrol={t("jadual.labelSkrol")}
              petunjukSkrol={t("jadual.petunjukSkrol")}
            />
          </div>
        </Bahagian>

        <Bahagian id="kalendar" tajuk={t("kalendar.tajuk")} modul={`${MODUL} · KalendarBulan`}>
          <div className={`${s.panel} ${s.kalendar}`}>
            <KalendarBulan
              locale={locale}
              tahun={tahun}
              bulan={bulan}
              hariMula={1}
              hariIni={hariIni}
              pilihan={hariIni}
              labelPilihan={t("kalendar.dipilih")}
              labelHariIni={t("kalendar.hariIni")}
            />
          </div>
        </Bahagian>

        <Bahagian id="kosong" tajuk={t("kosong.tajuk")} modul={`${MODUL} · KeadaanKosong`}>
          <KeadaanKosong
            tajuk={t("kosong.kepala")}
            teks={t("kosong.teks")}
            tindakan={<Butang jenis="kedua">{t("kosong.tindakan")}</Butang>}
          />
        </Bahagian>

        <Bahagian id="ralat" tajuk={t("ralat.tajuk")} modul={`${MODUL} · KeadaanRalat`}>
          <KeadaanRalat tajuk={t("ralat.kepala")} teks={t("ralat.teks")} />
        </Bahagian>

        <Bahagian id="memuat" tajuk={t("memuat.tajuk")} modul={`${MODUL} · Memuat`}>
          <Memuat label={t("memuat.label")} baris={3} />
        </Bahagian>

        <Bahagian
          id="kerangka"
          tajuk={t("kerangka.tajuk")}
          modul="@rangka/ui/kerangka · BarRangka, TogolBahasa, MenuAkaun, NavRangka"
        >
          <p className={s.pengenalan}>{t("kerangka.teks")}</p>
        </Bahagian>
      </main>
    </div>
  );
}
