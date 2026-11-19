"use client";

// The attendance lists of one sesi (R5, R7, R10): the expected people, then the extras apart. Where the viewer may mark by
// hand (`bolehTanda`, decided by the server) an unmarked expected row has "Tanda hadir", a manual row has a two-step
// "Batal tanda" (the first press asks, the second undoes; Escape or "Batal" cancels), and a self check-in row has no undo.
// The result of an action is text in an aria-live region of its section; a failed action leaves the row as it was.
// The server decides every right again in the action; hiding a control here is not enforcement. All text from messages.

import { Butang, Medan, Pilih } from "@rangka/ui/komponen";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { HasilManual } from "@/app/[locale]/o/[slug]/sesi/[id]/tindakan";
import type { BarisOrang } from "@/domain/kehadiran";
import s from "./senaraiKehadiran.module.css";

type Tindakan = (slug: string, locale: string, sesiId: string, penggunaId: string) => Promise<HasilManual>;

interface Props {
  slug: string;
  sesiId: string;
  dijangka: readonly BarisOrang[];
  tambahan: readonly BarisOrang[];
  /** The viewer may mark and undo marks in this sesi now. */
  bolehTanda: boolean;
  /** Members who may be added as an extra (empty unless `bolehTanda`). */
  calon: readonly { id: string; nama: string }[];
  /** Days manual marks stay open after close; set only while a closed sesi is inside that window. */
  hariNota: number | null;
  tanda: Tindakan;
  batal: Tindakan;
}

type Bahagian = "dijangka" | "tambahan";
interface Sedang {
  id: string;
  jenis: "tanda" | "batal";
}
interface Hasil {
  bahagian: Bahagian;
  ok: boolean;
  teks: string;
}

export default function SenaraiKehadiran(p: Props) {
  const t = useTranslations("hadir.kehadiran");
  const tMesej = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [sedang, setSedang] = useState<Sedang | null>(null);
  const [soal, setSoal] = useState<string | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [calon, setCalon] = useState("");
  const fokusSemula = useRef<string | null>(null);

  // After "Batal" or Escape the question goes and the focus returns to the button that opened it.
  useEffect(() => {
    if (soal === null && fokusSemula.current !== null) {
      document.getElementById(fokusSemula.current)?.focus();
      fokusSemula.current = null;
    }
  }, [soal]);

  async function laksana(jenis: Sedang["jenis"], orang: { id: string; nama: string }, bahagian: Bahagian) {
    setSedang({ id: orang.id, jenis });
    setHasil(null);
    let jawapan: HasilManual;
    try {
      jawapan = await (jenis === "tanda" ? p.tanda : p.batal)(p.slug, locale, p.sesiId, orang.id);
    } catch {
      jawapan = { ok: false, kunci: "hadir.kehadiran.gagalUmum" };
    }
    setSedang(null);
    setSoal(null);
    if (jawapan.ok) {
      setHasil({ bahagian, ok: true, teks: t(jenis === "tanda" ? "berjaya" : "dibatalkan", { nama: orang.nama }) });
      if (jenis === "tanda" && bahagian === "tambahan") setCalon("");
      router.refresh();
    } else {
      setHasil({ bahagian, ok: false, teks: tMesej(jawapan.kunci) });
    }
  }

  function tanyaBatal(id: string) {
    setHasil(null);
    setSoal(id);
  }

  function tutupSoal(id: string) {
    fokusSemula.current = `batal-${id}`;
    setSoal(null);
  }

  function padaKunci(e: KeyboardEvent<HTMLFieldSetElement>, id: string) {
    if (e.key === "Escape") tutupSoal(id);
  }

  const lalai = sedang !== null;

  function kawalan(b: BarisOrang, bahagian: Bahagian) {
    if (!p.bolehTanda) return null;
    const jalan = sedang?.id === b.id ? sedang.jenis : null;
    if (b.status === "tidakHadir") {
      return (
        <Butang
          jenis="kedua"
          disabled={lalai}
          sedang={jalan === "tanda"}
          labelSedang={t("tandaSedang")}
          aria-describedby={`nama-${b.id}`}
          onClick={() => laksana("tanda", b, bahagian)}
        >
          {t("tanda")}
        </Butang>
      );
    }
    if (!b.manual) return null; // a check-in by the person is never undone here
    if (soal !== b.id) {
      return (
        <Butang
          id={`batal-${b.id}`}
          jenis="kedua"
          disabled={lalai}
          aria-describedby={`nama-${b.id}`}
          onClick={() => tanyaBatal(b.id)}
        >
          {t("batal")}
        </Butang>
      );
    }
    return (
      <fieldset className={s.sahkan} onKeyDown={(e) => padaKunci(e, b.id)}>
        <legend className={s.soal}>{t("batalSoal", { nama: b.nama })}</legend>
        <div className={s.pilihan}>
          <Butang
            jenis="bahaya"
            autoFocus
            sedang={jalan === "batal"}
            labelSedang={t("batalSedang")}
            onClick={() => laksana("batal", b, bahagian)}
          >
            {t("batalSahkan")}
          </Butang>
          <Butang jenis="kedua" disabled={lalai} onClick={() => tutupSoal(b.id)}>
            {t("batalTidak")}
          </Butang>
        </div>
      </fieldset>
    );
  }

  function baris(b: BarisOrang, bahagian: Bahagian) {
    return (
      <li key={b.id} className={s.baris} data-baris={b.id} data-status={b.status}>
        <div className={s.kepala}>
          <span id={`nama-${b.id}`} className={s.nama} data-lajur="nama">
            {b.nama}
          </span>
          <span className={`${s.lencana} ${s[b.status]}`} data-lajur="status">
            {b.status === "tidakHadir" ? t("tidakHadir") : tMesej(`status.hadir.${b.status}`)}
          </span>
        </div>
        <p className={s.meta}>
          {b.masa !== null && (
            <span className={s.masa} data-lajur="masa">
              {t("masa", { masa: b.masa })}
            </span>
          )}
          {b.manual && (
            <span className={s.manual} data-lajur="manual">
              {t("manual", { nama: b.penandaNama ?? "" })}
            </span>
          )}
        </p>
        <div className={s.aksi}>{kawalan(b, bahagian)}</div>
      </li>
    );
  }

  const hasilDi = (bahagian: Bahagian) => (
    <div className={s.hasil} role="status" aria-live="polite" data-hasil={bahagian}>
      {hasil !== null && hasil.bahagian === bahagian && (
        <p className={`${s.hasilIsi} ${hasil.ok ? "" : s.hasilRalat}`} data-ok={hasil.ok ? "ya" : "tidak"}>
          {hasil.teks}
        </p>
      )}
    </div>
  );

  const tunjukTambahan = p.tambahan.length > 0 || p.bolehTanda;

  return (
    <>
      {p.hariNota !== null && (
        <p className={s.nota} data-nota>
          {t("nota", { hari: p.hariNota })}
        </p>
      )}

      <section className={s.bahagian} aria-labelledby="tajuk-dijangka">
        <h2 id="tajuk-dijangka" className={s.tajukBahagian}>
          {t("dijangka.tajuk")}
        </h2>
        {p.dijangka.length === 0 ? (
          <p className={s.kosong}>{t("dijangka.kosong")}</p>
        ) : (
          <ul className={s.senarai} data-senarai="dijangka">
            {p.dijangka.map((b) => baris(b, "dijangka"))}
          </ul>
        )}
        {hasilDi("dijangka")}
      </section>

      {tunjukTambahan && (
        <section className={s.bahagian} aria-labelledby="tajuk-tambahan">
          <h2 id="tajuk-tambahan" className={s.tajukBahagian}>
            {t("tambahan.tajuk")}
          </h2>
          <p className={s.bantuan}>{t("tambahan.bantuan")}</p>
          {p.tambahan.length === 0 ? (
            <p className={s.kosong}>{t("tambahan.kosong")}</p>
          ) : (
            <ul className={s.senarai} data-senarai="tambahan">
              {p.tambahan.map((b) => baris(b, "tambahan"))}
            </ul>
          )}
          {hasilDi("tambahan")}
          {p.bolehTanda && p.calon.length > 0 && (
            <form
              className={s.tambah}
              onSubmit={(e) => {
                e.preventDefault();
                const orang = p.calon.find((c) => c.id === calon);
                if (orang !== undefined) void laksana("tanda", orang, "tambahan");
              }}
            >
              <Medan id="tambah-calon" label={t("tambahLabel")}>
                {(atribut) => (
                  <Pilih {...atribut} value={calon} disabled={lalai} onChange={(e) => setCalon(e.target.value)}>
                    <option value="">{t("tambahPilih")}</option>
                    {p.calon.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama}
                      </option>
                    ))}
                  </Pilih>
                )}
              </Medan>
              <Butang
                type="submit"
                disabled={calon === "" || lalai}
                sedang={sedang?.id === calon && calon !== ""}
                labelSedang={t("tambahSedang")}
              >
                {t("tambah")}
              </Butang>
            </form>
          )}
        </section>
      )}
    </>
  );
}
