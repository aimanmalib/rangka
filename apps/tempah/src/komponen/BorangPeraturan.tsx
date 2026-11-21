"use client";

// The booking rules form (R3, R12): slot length, maximum length, days ahead, approval and the resource type list.
// Field errors come back from the server and show under their own field; the typed values stay.
// A type keeps its key for life (sumber refer to it), so the key is never shown or edited: a new row sends an empty key
// and the server derives it. The result is announced in the shared notice (`PenyediaNotis`).

import { type PetaMedan, paramRalat, petaRalat, ralatMedan } from "@rangka/teras";
import { Butang, fokusTampak } from "@rangka/ui/komponen";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useLayoutEffect, useRef, useState } from "react";
import type { HasilTetapanBorang } from "@/servis/tetapanBorang";
import type { TetapanTempah } from "@/tetapan/skema";
import MedanBorang, { SenaraiRalat } from "./MedanBorang";
import { useNotis } from "./PenyediaNotis";
import s from "./peraturan.module.css";

interface BarisJenis {
  /** Local id for React; not sent. */
  uid: number;
  /** Empty for a row added on this screen and not saved yet. */
  kunci: string;
  ms: string;
  en: string;
}

interface Props {
  slug: string;
  awal: TetapanTempah;
  /** Form limits from config, so the inputs and the server agree. */
  panjangLabelJenisMaks: number;
  bilJenisMaks: number;
  /** The server action. It reads the session itself and trusts nothing in `mentah`. */
  simpan: (slug: string, locale: string, mentah: unknown) => Promise<HasilTetapanBorang>;
}

const dariTetapan = (t: TetapanTempah): BarisJenis[] =>
  t.jenisSumber.map((j, uid) => ({ uid, kunci: j.kunci, ms: j.label.ms, en: j.label.en }));

export default function BorangPeraturan({ slug, awal, panjangLabelJenisMaks, bilJenisMaks, simpan }: Props) {
  const t = useTranslations("tempah.tetapan.peraturan");
  const tRalat = useTranslations();
  const locale = useLocale();
  const notis = useNotis();
  const id = useId();
  const [slot, setSlot] = useState(String(awal.panjangSlotMinit));
  const [maks, setMaks] = useState(String(awal.panjangMaksMinit));
  const [hari, setHari] = useState(String(awal.hariKeHadapan));
  const [kelulusan, setKelulusan] = useState(awal.perluKelulusan);
  const [baris, setBaris] = useState<BarisJenis[]>(() => dariTetapan(awal));
  const [ralat, setRalat] = useState<PetaMedan>({});
  const [sedang, setSedang] = useState(false);
  const uidBerikut = useRef(awal.jenisSumber.length);
  /** The row added last: its first field takes focus when it mounts. */
  const fokusUid = useRef<number | null>(null);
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
    const el = kawalan.current.get(medan) ?? kawalan.current.get("jenisSumber.0.label.ms");
    if (el !== undefined) fokusTampak(el);
  }, [ralat]);

  const teks = (medan: string): string[] =>
    ralatMedan(ralat, medan).map((r) => tRalat(r.kunci, paramRalat(locale, r.nilai)));
  // Row errors point at a row by position, so they are dropped when rows are added or removed.
  const ubahBaris = (seterusnya: BarisJenis[]) => {
    setRalat({});
    setBaris(seterusnya);
  };
  const tukar = (uid: number, ganti: Partial<BarisJenis>) =>
    setBaris((lama) => lama.map((b) => (b.uid === uid ? { ...b, ...ganti } : b)));

  function tambah() {
    const uid = uidBerikut.current++;
    fokusUid.current = uid;
    ubahBaris([...baris, { uid, kunci: "", ms: "", en: "" }]);
  }

  async function hantar(e: FormEvent) {
    e.preventDefault();
    if (sedang) return;
    setSedang(true);
    notis(null);
    try {
      const hasil = await simpan(slug, locale, {
        panjangSlotMinit: slot,
        panjangMaksMinit: maks,
        hariKeHadapan: hari,
        perluKelulusan: kelulusan,
        jenisKunci: baris.map((b) => b.kunci),
        jenisMs: baris.map((b) => b.ms),
        jenisEn: baris.map((b) => b.en),
      });
      if (hasil.ok) {
        // Show what was saved, including the keys the server gave to new rows.
        const simpanan = hasil.tetapan;
        setSlot(String(simpanan.panjangSlotMinit));
        setMaks(String(simpanan.panjangMaksMinit));
        setHari(String(simpanan.hariKeHadapan));
        setKelulusan(simpanan.perluKelulusan);
        setBaris(dariTetapan(simpanan));
        uidBerikut.current = simpanan.jenisSumber.length;
        setRalat({});
        notis({ jenis: "ok", teks: t("disimpan") });
      } else {
        const peta = petaRalat(hasil.ralat);
        setRalat(peta);
        // Visual order: the numbers, approval, then the type rows. A general error alone keeps focus where it is.
        const urutan = [
          "panjangSlotMinit",
          "panjangMaksMinit",
          "hariKeHadapan",
          "perluKelulusan",
          ...baris.flatMap((_, i) => [`jenisSumber.${i}.label.ms`, `jenisSumber.${i}.label.en`]),
          "jenisSumber",
        ];
        const pertama = urutan.find((m) => ralatMedan(peta, m).length > 0);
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

  const angka = [
    { medan: "panjangSlotMinit", label: t("panjangSlot"), nilai: slot, set: setSlot },
    { medan: "panjangMaksMinit", label: t("panjangMaks"), nilai: maks, set: setMaks },
    { medan: "hariKeHadapan", label: t("hariKeHadapan"), nilai: hari, set: setHari },
  ];
  const ralatSenarai = [...new Set(teks("jenisSumber"))];

  return (
    <form className={s.borang} onSubmit={hantar} noValidate>
      <div className={s.angka}>
        {angka.map((a) => (
          <MedanBorang key={a.medan} id={`${id}-${a.medan}`} label={a.label} ralat={teks(a.medan)}>
            {(p) => (
              <input
                {...p}
                ref={daftar(a.medan)}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={a.nilai}
                onChange={(e) => a.set(e.target.value)}
              />
            )}
          </MedanBorang>
        ))}
      </div>

      <MedanBorang id={`${id}-kelulusan`} label={t("perluKelulusan")} ralat={teks("perluKelulusan")} sebaris>
        {(p) => (
          <input
            {...p}
            ref={daftar("perluKelulusan")}
            type="checkbox"
            checked={kelulusan}
            onChange={(e) => setKelulusan(e.target.checked)}
          />
        )}
      </MedanBorang>

      <fieldset className={s.jenis}>
        <legend className={s.jenisTajuk}>{t("jenisTajuk")}</legend>
        <p className={s.jenisBantuan}>{t("jenisBantuan")}</p>
        <ul className={s.senaraiJenis}>
          {baris.map((b, i) => (
            <li key={b.uid} className={s.barisJenis}>
              <div className={s.pasangan}>
                {(["ms", "en"] as const).map((bahasa) => (
                  <MedanBorang
                    key={bahasa}
                    id={`${id}-jenis-${b.uid}-${bahasa}`}
                    label={t(bahasa === "ms" ? "labelMs" : "labelEn")}
                    ralat={teks(`jenisSumber.${i}.label.${bahasa}`)}
                  >
                    {(p) => (
                      <input
                        {...p}
                        type="text"
                        autoComplete="off"
                        maxLength={panjangLabelJenisMaks}
                        ref={(el: HTMLInputElement | null) => {
                          daftar(`jenisSumber.${i}.label.${bahasa}`)(el);
                          if (el !== null && bahasa === "ms" && fokusUid.current === b.uid) {
                            fokusUid.current = null;
                            el.focus();
                          }
                        }}
                        value={b[bahasa]}
                        onChange={(e) => tukar(b.uid, { [bahasa]: e.target.value })}
                      />
                    )}
                  </MedanBorang>
                ))}
              </div>
              <Butang
                jenis="kedua"
                className={s.buang}
                aria-label={t("buangNama", { nama: b.ms.trim() || b.en.trim() || String(i + 1) })}
                onClick={() => ubahBaris(baris.filter((x) => x.uid !== b.uid))}
              >
                {t("buang")}
              </Butang>
            </li>
          ))}
        </ul>
        {ralatSenarai.length > 0 && (
          <div className={s.ralatSenarai}>
            <SenaraiRalat id={`${id}-jenisSumber-ralat`} ralat={ralatSenarai} />
          </div>
        )}
        <Butang jenis="kedua" className={s.tambah} disabled={baris.length >= bilJenisMaks} onClick={tambah}>
          {t("tambahJenis")}
        </Butang>
      </fieldset>

      <div className={s.simpan}>
        <p id={`${id}-catatan`} className={s.catatan}>
          {t("catatan")}
        </p>
        <Butang type="submit" sedang={sedang} labelSedang={t("sedang")} aria-describedby={`${id}-catatan`}>
          {t("simpan")}
        </Butang>
      </div>
    </form>
  );
}
