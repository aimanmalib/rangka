"use client";

// The form to add a sumber or change one (R2, R12): names in both languages, a type from the current settings,
// an optional capacity. The server checks everything again and answers with field errors, which show under the field.
// A sumber whose stored type is no longer in the settings keeps it as the selected option (labelled with its key), so
// saving only the names never forces a type change.

import { type PetaMedan, paramRalat, petaRalat, ralatMedan } from "@rangka/teras";
import { Butang, fokusTampak } from "@rangka/ui/komponen";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useLayoutEffect, useRef, useState } from "react";
import type { HasilSumberBorang } from "@/servis/tetapanBorang";
import MedanBorang, { SenaraiRalat } from "./MedanBorang";
import { useNotis } from "./PenyediaNotis";
import s from "./sumberTetapan.module.css";

export interface PilihanJenis {
  kunci: string;
  /** Label in the language of the screen. */
  label: string;
}

export interface NilaiAwalSumber {
  id: string;
  namaMs: string;
  namaEn: string;
  jenis: string;
  kapasiti: number | null;
}

interface Props {
  slug: string;
  /** Present: change this sumber. Absent: add a new one. */
  awal?: NilaiAwalSumber;
  /** Types of the current settings. */
  jenis: readonly PilihanJenis[];
  /** The server action. It reads the session itself and trusts nothing in `mentah`. */
  simpan: (slug: string, locale: string, mentah: unknown) => Promise<HasilSumberBorang>;
  /** Called after a successful change (the row closes its form). */
  onSelesai?: () => void;
  onBatal?: () => void;
}

export default function BorangSumber({ slug, awal, jenis, simpan, onSelesai, onBatal }: Props) {
  const t = useTranslations("tempah.tetapan.sumber");
  const tRalat = useTranslations();
  const locale = useLocale();
  const notis = useNotis();
  const id = useId();

  const pilihan =
    awal === undefined || jenis.some((j) => j.kunci === awal.jenis)
      ? jenis
      : [{ kunci: awal.jenis, label: awal.jenis }, ...jenis];
  const kosong = { namaMs: "", namaEn: "", jenis: pilihan[0]?.kunci ?? "", kapasiti: "" };
  const mula = awal === undefined ? kosong : { ...awal, kapasiti: awal.kapasiti === null ? "" : String(awal.kapasiti) };

  const [namaMs, setNamaMs] = useState(mula.namaMs);
  const [namaEn, setNamaEn] = useState(mula.namaEn);
  const [kunciJenis, setKunciJenis] = useState(mula.jenis);
  const [kapasiti, setKapasiti] = useState(mula.kapasiti);
  const [ralat, setRalat] = useState<PetaMedan>({});
  const [sedang, setSedang] = useState(false);
  // Controls by the error path they answer to, so a failed save can focus the first invalid one.
  const kawalan = useRef(new Map<string, HTMLElement>());
  const daftar = (medan: string) => (el: HTMLElement | null) => {
    if (el === null) kawalan.current.delete(medan);
    else kawalan.current.set(medan, el);
  };

  /** The error path whose control takes focus after the next commit of the error map. */
  const fokusTertunda = useRef<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `ralat` is the trigger: it runs after the error map is committed.
  useLayoutEffect(() => {
    const medan = fokusTertunda.current;
    if (medan === null) return;
    fokusTertunda.current = null;
    const el = kawalan.current.get(medan);
    if (el !== undefined) fokusTampak(el);
  }, [ralat]);

  const teks = (medan: string): string[] => [
    ...new Set(ralatMedan(ralat, medan).map((r) => tRalat(r.kunci, paramRalat(locale, r.nilai)))),
  ];

  async function hantar(e: FormEvent) {
    e.preventDefault();
    if (sedang) return;
    setSedang(true);
    notis(null);
    try {
      const hasil = await simpan(slug, locale, {
        id: awal?.id ?? "",
        namaMs,
        namaEn,
        jenis: kunciJenis,
        kapasiti,
      });
      if (hasil.ok) {
        setRalat({});
        notis({ jenis: "ok", teks: t(awal === undefined ? "ditambah" : "disimpan") });
        if (awal === undefined) {
          setNamaMs(kosong.namaMs);
          setNamaEn(kosong.namaEn);
          setKapasiti(kosong.kapasiti);
        }
        onSelesai?.();
      } else {
        const peta = petaRalat(hasil.ralat);
        setRalat(peta);
        // Visual order: name BM, name EN (both answer to "nama"), type, capacity. A general error alone keeps focus.
        const pertama = ["nama", "jenis", "kapasiti"].find((m) => ralatMedan(peta, m).length > 0);
        if (pertama !== undefined) {
          // Focus runs in the layout effect below, once the error list is committed, so the scroll is measured on the final layout.
          fokusTertunda.current = pertama;
        }
        const umum = hasil.ralat.find((r) => r.medan === "umum");
        notis({ jenis: "ralat", teks: umum === undefined ? t("gagal") : tRalat(umum.kunci) });
      }
    } catch {
      notis({ jenis: "ralat", teks: t("gagalUmum") });
    } finally {
      setSedang(false);
    }
  }

  const ralatNama = teks("nama");
  // One error for the pair of names: the element below the pair, named by both inputs only while it exists.
  const idRalatNama = `${id}-nama-ralat`;
  const idNama = ralatNama.length > 0 ? idRalatNama : undefined;
  return (
    <form className={s.borang} onSubmit={hantar} noValidate>
      <div className={s.pasangan}>
        <MedanBorang id={`${id}-ms`} label={t("namaMs")} bersama={idNama}>
          {(p) => (
            <input
              {...p}
              ref={daftar("nama")}
              type="text"
              autoComplete="off"
              value={namaMs}
              onChange={(e) => setNamaMs(e.target.value)}
            />
          )}
        </MedanBorang>
        <MedanBorang id={`${id}-en`} label={t("namaEn")} bersama={idNama}>
          {(p) => (
            <input {...p} type="text" autoComplete="off" value={namaEn} onChange={(e) => setNamaEn(e.target.value)} />
          )}
        </MedanBorang>
      </div>
      {ralatNama.length > 0 && <SenaraiRalat id={idRalatNama} ralat={ralatNama} />}
      <MedanBorang id={`${id}-jenis`} label={t("jenis")} ralat={teks("jenis")}>
        {(p) => (
          <select {...p} ref={daftar("jenis")} value={kunciJenis} onChange={(e) => setKunciJenis(e.target.value)}>
            {pilihan.map((j) => (
              <option key={j.kunci} value={j.kunci}>
                {j.label}
              </option>
            ))}
          </select>
        )}
      </MedanBorang>
      <MedanBorang id={`${id}-kapasiti`} label={t("kapasiti")} bantuan={t("kapasitiBantuan")} ralat={teks("kapasiti")}>
        {(p) => (
          <input
            {...p}
            ref={daftar("kapasiti")}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={kapasiti}
            onChange={(e) => setKapasiti(e.target.value)}
          />
        )}
      </MedanBorang>
      {teks("umum").length > 0 && <SenaraiRalat id={`${id}-umum-ralat`} ralat={teks("umum")} />}
      <div className={s.aksi}>
        {onBatal !== undefined && (
          <Butang jenis="kedua" disabled={sedang} onClick={onBatal}>
            {t("batal")}
          </Butang>
        )}
        <Butang type="submit" sedang={sedang} labelSedang={t("sedang")}>
          {t(awal === undefined ? "tambah" : "simpan")}
        </Butang>
      </div>
    </form>
  );
}
