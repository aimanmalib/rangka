"use client";

// The Hadir settings form (R3, R12). The server action checks everything again and answers with field errors (message
// keys, translated here under their own field, linked with `aria-describedby`). Numbers are plain text inputs so the server
// sees what was typed. Values stay as typed after an error; the first invalid field gets focus. After a save the form
// takes the saved values back from the server, so a type added here keeps the key the server gave it.
// The sesi type list is `TetapanJenis`.

import { paramRalat, petaRalat, type RalatBorang, ralatMedan } from "@rangka/teras";
import { Butang, fokusTampak, Input, Medan } from "@rangka/ui/komponen";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { HadBorangTetapanHadir } from "@/domain/borangTetapan";
import { type KunciAngkaSkrin, kumpulanAngka, sasaranPertama, sasaranRalat } from "@/domain/ralatTetapanSkrin";
import type { HasilTetapanHadirBorang } from "@/servis/tetapanBorang";
import type { HadTetapanHadir, TetapanHadir } from "@/tetapan/skema";
import s from "./borangTetapanHadir.module.css";
import TetapanJenis, { type BarisJenis } from "./TetapanJenis";

interface Props {
  slug: string;
  tetapan: TetapanHadir;
  /** Allowed `[min, maks]` of each number (config), for the help texts. */
  julat: HadTetapanHadir;
  /** Form limits (config), the same ones the action checks. */
  had: HadBorangTetapanHadir;
  semuaPeranan: readonly string[];
  /** The server action. It reads the session itself and trusts nothing in `mentah`. */
  simpan: (slug: string, locale: string, mentah: FormData) => Promise<HasilTetapanHadirBorang>;
}

type Angka = Record<KunciAngkaSkrin, string>;

const angkaDari = (t: TetapanHadir): Angka => {
  const hasil = {} as Angka;
  for (const nama of Object.values(kumpulanAngka).flat()) hasil[nama] = String(t[nama]);
  return hasil;
};

const togol = (senarai: readonly string[], nilai: string): string[] =>
  senarai.includes(nilai) ? senarai.filter((x) => x !== nilai) : [...senarai, nilai];

export default function BorangTetapanHadir({ slug, tetapan, julat, had, semuaPeranan, simpan }: Props) {
  const t = useTranslations("hadir.tetapan");
  const tMesej = useTranslations();
  const tPeranan = useTranslations("peranan");
  const locale = useLocale();
  const id = useId();

  const urutanBaris = useRef(0);
  const barisDari = (tt: TetapanHadir): BarisJenis[] =>
    tt.jenisSesi.map((j) => ({ id: urutanBaris.current++, kunci: j.kunci, ms: j.label.ms, en: j.label.en }));

  const [angka, setAngka] = useState<Angka>(() => angkaDari(tetapan));
  const [grace, setGrace] = useState(String(tetapan.grace));
  const [peranan, setPeranan] = useState<string[]>([...tetapan.peranJangkaan]);
  const [jenis, setJenis] = useState<BarisJenis[]>(() => barisDari(tetapan));
  const [ralat, setRalat] = useState<RalatBorang[]>([]);
  const [sedang, setSedang] = useState(false);
  const [disimpan, setDisimpan] = useState(false);

  // Controls by the error path they answer to, for focus after a failed save or a new row.
  const kawalan = useRef(new Map<string, HTMLElement>());
  const daftar = (medan: string) => (el: HTMLElement | null) => {
    if (el === null) kawalan.current.delete(medan);
    else kawalan.current.set(medan, el);
  };
  const fokusBaris = useRef<number | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `jenis` is a trigger, the effect reads the control registry
  useEffect(() => {
    const n = fokusBaris.current;
    fokusBaris.current = null;
    const el = n === null ? undefined : kawalan.current.get(`jenisSesi.${n}.label.ms`);
    if (el !== undefined) fokusTampak(el);
  }, [jenis]);

  const peta = petaRalat(ralat.map((r) => ({ ...r, medan: sasaranRalat(r.medan) })));
  const teks = (sasaran: string): string | undefined => {
    const semua = ralatMedan(peta, sasaran).map((r) => tMesej(r.kunci, paramRalat(locale, r.nilai)));
    return semua.length === 0 ? undefined : [...new Set(semua)].join(" ");
  };

  async function hantar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sedang) return;
    setSedang(true);
    setDisimpan(false);
    const data = new FormData(e.currentTarget);
    let baru: RalatBorang[];
    try {
      const hasil = await simpan(slug, locale, data);
      if (hasil.ok) {
        setAngka(angkaDari(hasil.tetapan));
        setGrace(String(hasil.tetapan.grace));
        setPeranan([...hasil.tetapan.peranJangkaan]);
        setJenis(barisDari(hasil.tetapan));
        setRalat([]);
        setDisimpan(true);
        setSedang(false);
        return;
      }
      baru = hasil.ralat;
    } catch {
      baru = [{ medan: "umum", kunci: "hadir.tetapan.gagalUmum" }];
    }
    setRalat(baru);
    setSedang(false);
    const pertama = sasaranPertama(baru);
    // After the next paint, so the field already carries its error attributes when it takes focus.
    if (pertama !== null) {
      requestAnimationFrame(() => {
        const el = kawalan.current.get(pertama) ?? kawalan.current.get("jenisSesi.0.label.ms");
        if (el !== undefined) fokusTampak(el);
      });
    }
  }

  function tambahJenis() {
    if (jenis.length >= had.bilJenisMaks) return;
    fokusBaris.current = jenis.length;
    setJenis((j) => [...j, { id: urutanBaris.current++, kunci: "", ms: "", en: "" }]);
  }

  function buangJenis(idBaris: number) {
    const i = jenis.findIndex((b) => b.id === idBaris);
    fokusBaris.current = Math.min(i, jenis.length - 2) < 0 ? null : Math.min(i, jenis.length - 2);
    setJenis((j) => j.filter((b) => b.id !== idBaris));
    // Error paths name rows by position, which this removal changes.
    setRalat((r) => r.filter((x) => !x.medan.startsWith("jenisSesi.")));
  }

  const medanAngka = (nama: KunciAngkaSkrin) => (
    <Medan
      key={nama}
      id={`${id}-${nama}`}
      label={t(`medan.${nama}.label`)}
      petunjuk={t(`medan.${nama}.bantuan`, { min: julat[nama].min, maks: julat[nama].maks })}
      ralat={teks(nama)}
      wajib
    >
      {(a) => (
        <Input
          {...a}
          ref={daftar(nama)}
          name={nama}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={angka[nama]}
          onChange={(e) => setAngka((x) => ({ ...x, [nama]: e.target.value }))}
        />
      )}
    </Medan>
  );

  const ralatGrace = teks("grace");
  const ralatPeranan = teks("peranJangkaan");
  const ralatUmum = teks("umum");

  return (
    <form className={s.borang} onSubmit={hantar} onChange={() => setDisimpan(false)} noValidate data-borang-tetapan>
      <div role="alert">
        {ralatUmum !== undefined && (
          <p ref={daftar("umum")} tabIndex={-1} className={s.ralatUmum} data-ralat-umum>
            {ralatUmum}
          </p>
        )}
      </div>

      <fieldset className={s.kumpulan} data-kumpulan="kod">
        <legend className={s.legendKumpulan}>{t("kumpulan.kod")}</legend>
        <div className={s.angka}>{kumpulanAngka.kod.map(medanAngka)}</div>
        <fieldset
          className={`${s.kumpulan} ${s.dalam}`}
          aria-describedby={[`${id}-grace-bantuan`, ralatGrace === undefined ? null : `${id}-grace-ralat`]
            .filter(Boolean)
            .join(" ")}
        >
          <legend className={s.legend}>{t("medan.grace.label")}</legend>
          <p id={`${id}-grace-bantuan`} className={s.bantuan}>
            {t("medan.grace.bantuan")}
          </p>
          {(["0", "1"] as const).map((v, i) => (
            <div className={s.baris} key={v}>
              <input
                ref={i === 0 ? daftar("grace") : undefined}
                id={`${id}-grace-${v}`}
                className={s.kotak}
                type="radio"
                name="grace"
                value={v}
                checked={grace === v}
                aria-invalid={ralatGrace === undefined ? undefined : true}
                onChange={() => setGrace(v)}
              />
              <label htmlFor={`${id}-grace-${v}`}>
                {t(v === "0" ? "medan.grace.pilihan.tidak" : "medan.grace.pilihan.ya")}
              </label>
            </div>
          ))}
          {ralatGrace !== undefined && (
            <p id={`${id}-grace-ralat`} className={s.ralat}>
              {ralatGrace}
            </p>
          )}
        </fieldset>
      </fieldset>

      <fieldset className={s.kumpulan} data-kumpulan="cubaan">
        <legend className={s.legendKumpulan}>{t("kumpulan.cubaan")}</legend>
        <div className={s.angka}>{kumpulanAngka.cubaan.map(medanAngka)}</div>
      </fieldset>

      <fieldset className={s.kumpulan} data-kumpulan="sesi">
        <legend className={s.legendKumpulan}>{t("kumpulan.sesi")}</legend>
        <div className={s.angka}>{kumpulanAngka.sesi.map(medanAngka)}</div>
      </fieldset>

      <fieldset
        className={s.kumpulan}
        data-kumpulan="peranan"
        aria-describedby={[`${id}-peranan-bantuan`, ralatPeranan === undefined ? null : `${id}-peranan-ralat`]
          .filter(Boolean)
          .join(" ")}
      >
        <legend className={s.legendKumpulan}>{t("peranan.label")}</legend>
        <p id={`${id}-peranan-bantuan`} className={s.bantuan}>
          {t("peranan.bantuan")}
        </p>
        {semuaPeranan.map((r, i) => (
          <div className={s.baris} key={r}>
            <input
              ref={i === 0 ? daftar("peranJangkaan") : undefined}
              id={`${id}-peranan-${r}`}
              className={s.kotak}
              type="checkbox"
              name="peranJangkaan"
              value={r}
              checked={peranan.includes(r)}
              aria-invalid={ralatPeranan === undefined ? undefined : true}
              onChange={() => setPeranan((p) => togol(p, r))}
            />
            <label htmlFor={`${id}-peranan-${r}`}>{tPeranan(r)}</label>
          </div>
        ))}
        {ralatPeranan !== undefined && (
          <p id={`${id}-peranan-ralat`} className={s.ralat}>
            {ralatPeranan}
          </p>
        )}
      </fieldset>

      <TetapanJenis
        id={`${id}-jenis`}
        baris={jenis}
        onUbah={(idBaris, bahasa, nilai) =>
          setJenis((j) => j.map((b) => (b.id === idBaris ? { ...b, [bahasa]: nilai } : b)))
        }
        onTambah={tambahJenis}
        onBuang={buangJenis}
        bilMaks={had.bilJenisMaks}
        panjangMaks={had.panjangLabelJenisMaks}
        ralatSenarai={teks("jenisSesi")}
        ralatBaris={(i, bahasa) => teks(`jenisSesi.${i}.label.${bahasa}`)}
        daftarRef={daftar}
      />

      <div className={s.aksi}>
        <Butang type="submit" sedang={sedang} labelSedang={t("sedang")}>
          {t("simpan")}
        </Butang>
        {/* The live region stays mounted, so the saved notice is announced when it appears. */}
        <div role="status" aria-live="polite">
          {disimpan && (
            <p className={s.berjaya} data-disimpan>
              {t("disimpan")}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
