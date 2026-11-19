"use client";

// The projector page (R6, R9). The server renders the shell of the page with no kod: this component fetches it and
// shows it only while the last answer is current (see `keadaanPapan`). Every state has its own text, never colour alone.
// No names are shown anywhere. The kod, the countdown and the count come from the polling endpoint.

import { useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import { bahagianBaki, type JenisPapan } from "@/domain/papanKod";
import s from "./papan.module.css";
import TutupSesi from "./TutupSesi";
import { usePapanKod } from "./usePapanKod";

type Tutup = Parameters<typeof TutupSesi>[0]["tutup"];

interface Props {
  slug: string;
  sesiId: string;
  /** Same-origin URL of the polling endpoint. */
  urlDenyut: string;
  /** Polling interval in seconds (organisation setting, read on each page load). */
  saatDenyut: number;
  /** Redraw interval of the countdown in ms (config). */
  segarMs: number;
  /** Length of one code window in seconds (copied onto the sesi); only scales the bar. */
  saatPutaran: number;
  /** Digits of the kod of this sesi; only sizes the type. */
  panjangKod: number;
  /** The QR drawn by the server (inline SVG, encodes the check-in URL only). */
  qr: ReactNode;
  /** Check-in address in text, the same URL as in the QR. */
  alamat: string;
  /** Show the close control (staf and pentadbir). */
  bolehTutup: boolean;
  tutup: Tutup;
}

/** Message key of the state label shown in the live region. */
const kunciLabel: Record<JenisPapan, string> = {
  memuat: "keadaan.memuat",
  semasa: "hadir.paparan.terkini",
  tidakTerkini: "status.hadir.tidakTerkini",
  menunggu: "status.hadir.menungguKod",
  belumMula: "status.hadir.belumMula",
  ditutup: "hadir.paparan.ditutupTajuk",
};

export default function PapanKod(p: Props) {
  const t = useTranslations("hadir.paparan");
  const tMesej = useTranslations();
  const { papan, selaraskan } = usePapanKod({
    url: p.urlDenyut,
    selangMs: p.saatDenyut * 1000,
    segarMs: p.segarMs,
  });
  const { jenis, kiraan } = papan;
  const adaKod = jenis === "memuat" || jenis === "semasa" || jenis === "tidakTerkini" || jenis === "menunggu";
  const baki = papan.bakiMs === undefined ? 0 : bahagianBaki(papan.bakiMs, p.saatPutaran * 1000);

  return (
    <div className={s.papan} data-keadaan={jenis}>
      <section className={s.utama} aria-label={t("tajuk")}>
        {adaKod && (
          <>
            <p className={s.kodLabel}>{t("kod")}</p>
            <div className={s.kodKotak} style={{ "--n": p.panjangKod } as CSSProperties}>
              {papan.kod === undefined ? (
                <p className={s.kodKosong} aria-hidden="true">
                  {"\u00a0"}
                </p>
              ) : (
                <p className={s.kod} data-kod>
                  {papan.kod}
                </p>
              )}
            </div>
          </>
        )}

        {/* Announces state changes only: its text changes when the state does, not every second. */}
        <div className={s.status} role="status" aria-live="polite" aria-atomic="true" data-status>
          <p className={s.statusLabel}>{tMesej(kunciLabel[jenis])}</p>
          {jenis === "tidakTerkini" && <p className={s.statusTeks}>{t("tidakTerkiniTeks")}</p>}
          {jenis === "ditutup" && <p className={s.statusTeks}>{t("ditutupTeks")}</p>}
        </div>

        {adaKod && (
          <div className={s.hitung}>
            <div className={s.bar} aria-hidden="true" data-bar>
              <div className={s.isi} style={{ transform: `scaleX(${baki})` }} data-bar-isi />
            </div>
            <p className={s.baki} data-baki>
              {jenis === "semasa" && papan.saat !== undefined ? t("baki", { saat: papan.saat }) : "\u00a0"}
            </p>
          </div>
        )}

        {kiraan !== null && (
          <p className={s.kiraan}>
            <span data-kiraan>{t("kiraan", { hadir: kiraan.x, dijangka: kiraan.y })}</span>
            {kiraan.tambahan > 0 && (
              <span className={s.tambahan} data-tambahan>
                {t("tambahan", { tambahan: kiraan.tambahan })}
              </span>
            )}
          </p>
        )}
        <p className={s.nota}>{t("tiadaNama")}</p>

        {p.bolehTutup && jenis !== "ditutup" && (
          <TutupSesi slug={p.slug} sesiId={p.sesiId} tutup={p.tutup} selepas={selaraskan} />
        )}
      </section>

      {jenis !== "ditutup" && (
        <aside className={s.sisi} aria-label={t("arahan")}>
          <p className={s.arahan}>{t("arahan")}</p>
          <div className={s.qr}>{p.qr}</div>
          <p className={s.alamat}>
            <span className={s.label}>{t("alamat")}</span>
            <span className={s.alamatNilai} data-alamat>
              {p.alamat}
            </span>
          </p>
        </aside>
      )}
    </div>
  );
}
