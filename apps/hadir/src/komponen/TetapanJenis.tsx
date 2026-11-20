"use client";

// The sesi type list of the Hadir settings form (R2, R12). Controlled by the form: this file owns no state.
// One header row for the whole list, then per type two label inputs and a remove button. The key of a type that already
// exists travels in a hidden `jenisKunci` input and is never shown or edited (sesi refer to it); a new row sends an empty
// key and the server derives one. Errors arrive as text, already translated, and are linked with `aria-describedby`.

import { Butang, Input } from "@rangka/ui/komponen";
import { useLocale, useTranslations } from "next-intl";
import type { Ref } from "react";
import s from "./borangTetapanHadir.module.css";

export interface BarisJenis {
  /** Local identity of the row (React key); not the stored key. */
  id: number;
  /** Stored key; empty for a row added on this screen. */
  kunci: string;
  ms: string;
  en: string;
}

export type BahasaJenis = "ms" | "en";

interface Props {
  id: string;
  baris: readonly BarisJenis[];
  onUbah: (id: number, bahasa: BahasaJenis, nilai: string) => void;
  onTambah: () => void;
  onBuang: (id: number) => void;
  bilMaks: number;
  panjangMaks: number;
  /** Translated errors of the list as a whole (count, a type still in use). */
  ralatSenarai?: string;
  /** Translated errors of one label input, by row position and language. */
  ralatBaris: (indeks: number, bahasa: BahasaJenis) => string | undefined;
  /** Callback ref that registers a control under its error path, for focus after a failed save. */
  daftarRef: (medan: string) => Ref<HTMLInputElement>;
}

export default function TetapanJenis(p: Props) {
  const t = useTranslations("hadir.tetapan.jenis");
  const locale = useLocale();
  const penuh = p.baris.length >= p.bilMaks;
  const idBantuan = `${p.id}-bantuan`;
  const idRalat = `${p.id}-ralat`;
  const idPenuh = `${p.id}-penuh`;
  const huraian = [idBantuan, p.ralatSenarai === undefined ? null : idRalat].filter(Boolean).join(" ");

  return (
    <fieldset className={s.kumpulan} aria-describedby={huraian} data-kumpulan="jenis">
      <legend className={s.legendKumpulan}>{t("label")}</legend>
      <p id={idBantuan} className={s.bantuan}>
        {t("bantuan")}
      </p>

      {p.baris.length === 0 ? (
        <p className={s.bantuan}>{t("kosong")}</p>
      ) : (
        <>
          {/* Shown once. Each input below has its own accessible name, so this row is hidden from assistive technology. */}
          <div className={`${s.jenisSel} ${s.kepala}`} aria-hidden="true" data-kepala-jenis>
            <span>{t("labelMs")}</span>
            <span>{t("labelEn")}</span>
            <span />
          </div>
          <ul className={s.senaraiJenis}>
            {p.baris.map((b, i) => {
              const ralatMs = p.ralatBaris(i, "ms");
              const ralatEn = p.ralatBaris(i, "en");
              const label = (locale === "en" ? b.en : b.ms).trim() || (locale === "en" ? b.ms : b.en).trim();
              const hanya = (bahasa: BahasaJenis, ralat: string | undefined) => ({
                id: `${p.id}-${b.id}-${bahasa}`,
                name: bahasa === "ms" ? "jenisMs" : "jenisEn",
                ref: p.daftarRef(`jenisSesi.${i}.label.${bahasa}`),
                value: b[bahasa],
                maxLength: p.panjangMaks,
                autoComplete: "off" as const,
                className: s.inputJenis,
                "aria-label": t(bahasa === "ms" ? "inputMs" : "inputEn", { no: i + 1 }),
                "aria-invalid": ralat === undefined ? undefined : (true as const),
                "aria-describedby": ralat === undefined ? undefined : `${p.id}-${b.id}-${bahasa}-ralat`,
                onChange: (e: { target: { value: string } }) => p.onUbah(b.id, bahasa, e.target.value),
              });
              return (
                <li key={b.id} className={s.jenisBaris} data-baris-jenis>
                  <div className={s.jenisSel}>
                    <input type="hidden" name="jenisKunci" value={b.kunci} />
                    <Input {...hanya("ms", ralatMs)} />
                    <Input {...hanya("en", ralatEn)} />
                    <button
                      type="button"
                      className={s.buang}
                      aria-label={t("buangLabel", { label: label === "" ? String(i + 1) : label })}
                      onClick={() => p.onBuang(b.id)}
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
                        <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="1.75" />
                      </svg>
                    </button>
                  </div>
                  {ralatMs !== undefined && (
                    <p id={`${p.id}-${b.id}-ms-ralat`} className={s.ralat}>
                      {ralatMs}
                    </p>
                  )}
                  {ralatEn !== undefined && (
                    <p id={`${p.id}-${b.id}-en-ralat`} className={s.ralat}>
                      {ralatEn}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {p.ralatSenarai !== undefined && (
        <p id={idRalat} className={s.ralat}>
          {p.ralatSenarai}
        </p>
      )}

      <Butang
        jenis="kedua"
        onClick={p.onTambah}
        disabled={penuh}
        aria-describedby={penuh ? idPenuh : undefined}
        data-tambah-jenis
      >
        {t("tambah")}
      </Butang>
      {penuh && (
        <p id={idPenuh} className={s.bantuan}>
          {t("penuh", { had: p.bilMaks })}
        </p>
      )}
    </fieldset>
  );
}
