"use client";

// One sumber as a ruled line of the settings screen (R2, R12): both names, type, capacity, and its controls.
// Edit opens the form in place. Deactivating asks once, saying that existing bookings are kept; reactivating is direct.
// Nothing is ever deleted. An inactive sumber is marked with text.

import { Butang } from "@rangka/ui/komponen";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Link } from "@/i18n/navigation";
import type { HasilSumberBorang, HasilTogolBorang } from "@/servis/tetapanBorang";
import BorangSumber, { type NilaiAwalSumber, type PilihanJenis } from "./BorangSumber";
import b from "./barisTempahan.module.css";
import LencanaStatus from "./LencanaStatus";
import { useNotis } from "./PenyediaNotis";
import s from "./sumberTetapan.module.css";

type Mod = "lihat" | "sunting" | "sahNyahaktif";

interface Props {
  slug: string;
  sumber: NilaiAwalSumber & { aktif: boolean };
  /** The type's label in the language of the screen, or its key when the settings no longer list it. */
  labelJenis: string;
  /** Types of the current settings, for the edit form. */
  jenis: readonly PilihanJenis[];
  /** The server actions. They read the session themselves and trust nothing in `mentah`. */
  simpan: (slug: string, locale: string, mentah: unknown) => Promise<HasilSumberBorang>;
  togol: (slug: string, locale: string, mentah: unknown) => Promise<HasilTogolBorang>;
}

export default function BarisSumber({ slug, sumber, labelJenis, jenis, simpan, togol }: Props) {
  const t = useTranslations("tempah.tetapan.sumber");
  const tQr = useTranslations("tempah.qr");
  const tRalat = useTranslations();
  const locale = useLocale();
  const notis = useNotis();
  const idNama = useId();
  const [mod, setMod] = useState<Mod>("lihat");
  const [sedang, setSedang] = useState(false);
  const [ralat, setRalat] = useState<string | null>(null);

  async function ubahAktif(aktif: boolean) {
    if (sedang) return;
    setSedang(true);
    setRalat(null);
    notis(null);
    try {
      const hasil = await togol(slug, locale, { id: sumber.id, aktif });
      if (hasil.ok) {
        notis({ jenis: "ok", teks: t(aktif ? "diaktifkan" : "dinyahaktifkan") });
        setMod("lihat");
      } else {
        const pertama = hasil.ralat[0];
        setRalat(pertama === undefined ? t("gagalUmum") : tRalat(pertama.kunci));
      }
    } catch {
      setRalat(t("gagalUmum"));
    } finally {
      setSedang(false);
    }
  }

  const rincian = [
    { kunci: "namaMs", nilai: sumber.namaMs },
    { kunci: "namaEn", nilai: sumber.namaEn },
    { kunci: "jenis", nilai: labelJenis },
    { kunci: "kapasiti", nilai: sumber.kapasiti === null ? t("tanpaKapasiti") : String(sumber.kapasiti) },
  ] as const;

  return (
    <li className={sumber.aktif ? b.baris : `${b.baris} ${s.tidakAktif}`}>
      {mod === "sunting" ? (
        <BorangSumber
          slug={slug}
          awal={sumber}
          jenis={jenis}
          simpan={simpan}
          onSelesai={() => setMod("lihat")}
          onBatal={() => setMod("lihat")}
        />
      ) : (
        <>
          <div className={b.kepala}>
            <p className={`${s.nilai} ${s.nama}`} id={idNama}>
              {sumber.namaMs}
            </p>
            {!sumber.aktif && <LencanaStatus status="dibatalkan" label={t("tidakAktif")} />}
          </div>
          <dl className={s.rincian}>
            {rincian.map((r) => (
              <div key={r.kunci}>
                <dt className={s.istilah}>{t(r.kunci)}</dt>
                <dd className={`${s.nilai} ${r.kunci === "kapasiti" ? s.angka : ""}`}>{r.nilai}</dd>
              </div>
            ))}
          </dl>

          {mod === "lihat" && (
            <div className={s.aksi}>
              <Butang jenis="kedua" aria-describedby={idNama} onClick={() => setMod("sunting")}>
                {t("sunting")}
              </Butang>
              {sumber.aktif ? (
                <>
                  <Butang jenis="bahaya" aria-describedby={idNama} onClick={() => setMod("sahNyahaktif")}>
                    {t("nyahaktif")}
                  </Butang>
                  <Link
                    href={`/o/${encodeURIComponent(slug)}/sumber/${encodeURIComponent(sumber.id)}/cetak`}
                    prefetch={false}
                    className={s.pautanCetak}
                    aria-label={tQr("pautanNama", { nama: sumber.namaMs })}
                  >
                    {tQr("pautan")}
                  </Link>
                </>
              ) : (
                <Butang
                  jenis="kedua"
                  aria-describedby={idNama}
                  sedang={sedang}
                  labelSedang={t("sedang")}
                  onClick={() => ubahAktif(true)}
                >
                  {t("aktifSemula")}
                </Butang>
              )}
            </div>
          )}

          {mod === "sahNyahaktif" && (
            <>
              <p className={s.penjelasan}>{t("nyahaktifPenjelasan")}</p>
              <div className={s.aksi}>
                <Butang jenis="kedua" disabled={sedang} onClick={() => setMod("lihat")}>
                  {t("batal")}
                </Butang>
                <Butang
                  jenis="bahayaPenuh"
                  aria-describedby={idNama}
                  sedang={sedang}
                  labelSedang={t("sedang")}
                  onClick={() => ubahAktif(false)}
                >
                  {t("sahkanNyahaktif")}
                </Butang>
              </div>
            </>
          )}

          {ralat !== null && (
            <p role="alert" className={s.ralat}>
              {ralat}
            </p>
          )}
        </>
      )}
    </li>
  );
}
