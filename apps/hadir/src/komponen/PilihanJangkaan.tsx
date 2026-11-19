"use client";

// Who is expected (R5): by role (checkboxes of roles) or a chosen subset (checkboxes of the organisation's members),
// with the note that the list is a snapshot. Controlled by the form; owns no state of its own. All text from messages.

import type { Peranan } from "@rangka/teras";
import { useTranslations } from "next-intl";
import type { Ref } from "react";
import type { AhliRingkas } from "@/servis/ahli";
import s from "./borangSesi.module.css";

export type ModJangkaan = "peranan" | "pilihan";

interface Props {
  id: string;
  mod: ModJangkaan;
  onMod: (mod: ModJangkaan) => void;
  semuaPeranan: readonly Peranan[];
  peranan: readonly string[];
  onPeranan: (peranan: string) => void;
  ahli: readonly AhliRingkas[];
  pengguna: readonly string[];
  onPengguna: (id: string) => void;
  /** Translated error of this group, if any. */
  ralat?: string;
  /** Focus target when this group is the first invalid field. */
  refPertama: Ref<HTMLInputElement>;
}

export default function PilihanJangkaan(p: Props) {
  const t = useTranslations("hadir.buka.jangkaan");
  const tPeranan = useTranslations("peranan");
  const idNota = `${p.id}-nota`;
  const idRalat = `${p.id}-ralat`;
  const idBantuan = `${p.id}-bantuan`;
  const huraian = [idBantuan, idNota, p.ralat === undefined ? null : idRalat].filter(Boolean).join(" ");

  return (
    <fieldset className={s.kumpulan} aria-describedby={huraian}>
      <legend className={s.legend}>{t("tajuk")}</legend>

      {(["peranan", "pilihan"] as const).map((m, i) => (
        <div className={s.baris} key={m}>
          <input
            ref={i === 0 ? p.refPertama : undefined}
            id={`${p.id}-mod-${m}`}
            className={s.kotak}
            type="radio"
            name={`${p.id}-mod`}
            value={m}
            checked={p.mod === m}
            onChange={() => p.onMod(m)}
          />
          <label htmlFor={`${p.id}-mod-${m}`}>{t(m)}</label>
        </div>
      ))}

      <p id={idBantuan} className={s.bantuan}>
        {t(p.mod === "peranan" ? "peranBantuan" : "pilihBantuan")}
      </p>

      {p.mod === "peranan" ? (
        <fieldset className={`${s.kumpulan} ${s.dalam}`}>
          <legend className={s.legend}>{t("peranLabel")}</legend>
          {p.semuaPeranan.map((r) => (
            <div className={s.baris} key={r}>
              <input
                id={`${p.id}-peranan-${r}`}
                className={s.kotak}
                type="checkbox"
                checked={p.peranan.includes(r)}
                onChange={() => p.onPeranan(r)}
              />
              <label htmlFor={`${p.id}-peranan-${r}`}>{tPeranan(r)}</label>
            </div>
          ))}
        </fieldset>
      ) : (
        <fieldset className={`${s.kumpulan} ${s.dalam}`}>
          <legend className={s.legend}>{t("ahliLabel")}</legend>
          {p.ahli.length === 0 ? (
            <p className={s.bantuan}>{t("tiadaAhli")}</p>
          ) : (
            <div className={s.senarai}>
              {p.ahli.map((a) => (
                <div className={s.baris} key={a.id}>
                  <input
                    id={`${p.id}-ahli-${a.id}`}
                    className={s.kotak}
                    type="checkbox"
                    checked={p.pengguna.includes(a.id)}
                    onChange={() => p.onPengguna(a.id)}
                  />
                  <label htmlFor={`${p.id}-ahli-${a.id}`}>
                    {a.nama} <span className={s.kecil}>({tPeranan(a.peranan)})</span>
                  </label>
                </div>
              ))}
            </div>
          )}
        </fieldset>
      )}

      <p id={idNota} className={s.nota}>
        {t("nota")}
      </p>
      {p.ralat !== undefined && (
        <p id={idRalat} className={s.ralat}>
          {p.ralat}
        </p>
      )}
    </fieldset>
  );
}
