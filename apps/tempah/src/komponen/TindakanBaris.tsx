"use client";

// The buttons of one tempahan row: approve, reject (with an optional reason) and cancel (with an inline second tap).
// Only the controls the page chose to show are rendered; the server checks the role again (R10). The result of a
// success goes to the shared notice (`PenyediaNotis`); an error stays in the row so it is read where it happened.

import { Butang } from "@rangka/ui/komponen";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { panjangAksara } from "@/domain/borang";
import type { SasaranStatus } from "@/domain/keputusan";
import type { HasilUbahBorang } from "@/servis/statusBorang";
import { useNotis } from "./PenyediaNotis";
import s from "./tindakanBaris.module.css";

export type Aksi = "lulus" | "tolak" | "batal";
type Mod = "rehat" | "tolak" | "batal";

interface Props {
  slug: string;
  id: string;
  aksi: readonly Aksi[];
  /** Id of the element that names the row (the sumber heading), so each button is read with its row. */
  idRingkas: string;
  /** From config, so the counter and the server agree. */
  panjangSebabMaks: number;
  /** The server action. It reads the session itself and trusts nothing in `mentah`. */
  ubah: (slug: string, locale: string, mentah: unknown) => Promise<HasilUbahBorang>;
}

export default function TindakanBaris({ slug, id, aksi, idRingkas, panjangSebabMaks, ubah }: Props) {
  const t = useTranslations("tempah.tindakan");
  const tRalat = useTranslations();
  const locale = useLocale();
  const notis = useNotis();
  const [mod, setMod] = useState<Mod>("rehat");
  const [sebab, setSebab] = useState("");
  const [sedang, setSedang] = useState(false);
  const [ralat, setRalat] = useState<string | null>(null);
  const idSebab = useId();
  const kawasanSebab = useRef<HTMLTextAreaElement | null>(null);
  const akar = useRef<HTMLDivElement | null>(null);
  const baruBuka = useRef(false);

  // Move focus into the part that opened, so a keyboard user does not have to search for it.
  useEffect(() => {
    if (!baruBuka.current) return;
    baruBuka.current = false;
    if (mod === "tolak") kawasanSebab.current?.focus();
    if (mod === "batal") akar.current?.querySelector<HTMLButtonElement>("[data-sahkan]")?.focus();
  }, [mod]);

  const buka = (m: Mod) => {
    baruBuka.current = true;
    setRalat(null);
    setMod(m);
  };
  const tutup = () => {
    setSebab("");
    setRalat(null);
    setMod("rehat");
  };

  const bil = panjangAksara(sebab.trim());
  const terlalu = bil > panjangSebabMaks;
  const teksBil = terlalu
    ? tRalat("ralat.tempah.sebabPanjang", { had: panjangSebabMaks })
    : t("bilAksara", { bil, maks: panjangSebabMaks });

  async function hantar(ke: SasaranStatus) {
    if (sedang) return;
    setSedang(true);
    setRalat(null);
    notis(null);
    try {
      const hasil = await ubah(slug, locale, { id, ke, sebab: ke === "ditolak" ? sebab : undefined });
      if (hasil.ok) {
        notis({ jenis: "ok", teks: t(`berjaya.${hasil.status}`) });
        tutup();
      } else {
        setRalat(tRalat(hasil.ralat, { ...hasil.param }));
      }
    } catch {
      setRalat(t("gagalUmum"));
    } finally {
      setSedang(false);
    }
  }

  const ada = (a: Aksi) => aksi.includes(a);

  return (
    <div ref={akar} className={s.akar}>
      {mod === "rehat" && (
        <div className={s.aksi}>
          {ada("lulus") && (
            <Butang
              sedang={sedang}
              labelSedang={t("sedang")}
              aria-describedby={idRingkas}
              onClick={() => hantar("diluluskan")}
            >
              {t("lulus")}
            </Butang>
          )}
          {ada("tolak") && (
            <Butang jenis="bahaya" disabled={sedang} aria-describedby={idRingkas} onClick={() => buka("tolak")}>
              {t("tolak")}
            </Butang>
          )}
          {ada("batal") && (
            <Butang jenis="bahaya" disabled={sedang} aria-describedby={idRingkas} onClick={() => buka("batal")}>
              {t("batalTempahan")}
            </Butang>
          )}
        </div>
      )}

      {mod === "tolak" && (
        <form
          className={s.borang}
          onSubmit={(e) => {
            e.preventDefault();
            if (!terlalu) void hantar("ditolak");
          }}
        >
          <label htmlFor={idSebab} className={s.label}>
            {t("sebab")}
          </label>
          <textarea
            id={idSebab}
            ref={kawasanSebab}
            className={s.kawasan}
            rows={3}
            value={sebab}
            aria-invalid={terlalu ? true : undefined}
            aria-describedby={`${idSebab}-bil`}
            onChange={(e) => setSebab(e.target.value)}
          />
          <p id={`${idSebab}-bil`} className={terlalu ? `${s.bil} ${s.lebih}` : s.bil}>
            {teksBil}
          </p>
          <div className={s.aksi}>
            <Butang jenis="kedua" disabled={sedang} onClick={tutup}>
              {t("kembali")}
            </Butang>
            <Butang
              jenis="bahayaPenuh"
              type="submit"
              sedang={sedang}
              labelSedang={t("sedang")}
              disabled={terlalu}
              aria-describedby={idRingkas}
            >
              {t("sahkanTolak")}
            </Butang>
          </div>
        </form>
      )}

      {mod === "batal" && (
        <div className={s.aksi}>
          <Butang jenis="kedua" disabled={sedang} onClick={tutup}>
            {t("kembali")}
          </Butang>
          <Butang
            jenis="bahayaPenuh"
            data-sahkan=""
            sedang={sedang}
            labelSedang={t("sedang")}
            aria-describedby={idRingkas}
            onClick={() => hantar("dibatalkan")}
          >
            {t("sahkanBatal")}
          </Butang>
        </div>
      )}

      {ralat !== null && (
        <p role="alert" className={s.ralat}>
          {ralat}
        </p>
      )}
    </div>
  );
}
