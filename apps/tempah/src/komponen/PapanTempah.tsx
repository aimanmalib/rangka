"use client";

// The day grid for a role that may book (R6, R8, R10): selection state, the action bar and the result of the server action.
// The rules live in `domain/pilihan.ts`; the booking itself is the server action passed in as `tempah`.

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import type { Julat } from "@/domain/bertindih";
import type { BarisGrid } from "@/domain/paparan";
import { julatPilihan, keadaanPilihan, ketuk as ketukPilihan, type Pilihan } from "@/domain/pilihan";
import type { HasilTempah } from "@/servis/tempahanBorang";
import BarTempah from "./BarTempah";
import GridSlot, { type Interaksi } from "./GridSlot";
import { teksGrid } from "./teksGrid";

interface Props {
  slug: string;
  tarikh: string;
  sumber: readonly { id: string; nama: string }[];
  baris: readonly BarisGrid[];
  lihatNama: boolean;
  panjangTajukMaks: number;
  /** The server action. It reads the session itself and trusts nothing in `mentah`. */
  tempah: (slug: string, locale: string, mentah: unknown) => Promise<HasilTempah>;
}

type Mesej = { jenis: "ok" | "ralat"; teks: string };

export default function PapanTempah({ slug, tarikh, sumber, baris, lihatNama, panjangTajukMaks, tempah }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const [pilihan, setPilihan] = useState<Pilihan | null>(null);
  const [tajuk, setTajuk] = useState("");
  const [bertembung, setBertembung] = useState<Julat | null>(null);
  const [mesej, setMesej] = useState<Mesej | null>(null);
  const [sedang, setSedang] = useState(false);

  const kolom = useMemo(() => new Map(sumber.map((r, j) => [r.id, j])), [sumber]);
  const bebas = useCallback(
    (id: string, i: number) => baris[i]?.sel[kolom.get(id) ?? -1]?.keadaan === "bebas",
    [baris, kolom],
  );
  const keadaan = (id: string, i: number) => keadaanPilihan(pilihan, id, i, baris, bebas, bertembung);

  function ketuk(id: string, i: number) {
    if (sedang) return;
    setMesej(null);
    setBertembung(null);
    setPilihan(ketukPilihan(pilihan, id, i, baris, bebas));
  }

  function kosongkan() {
    setPilihan(null);
    setBertembung(null);
    setMesej(null);
    setTajuk("");
  }

  const julat = pilihan === null ? null : julatPilihan(pilihan, baris);
  const konflik =
    pilihan !== null &&
    Array.from({ length: pilihan.hingga - pilihan.dari + 1 }, (_, n) => pilihan.dari + n).some(
      (i) => keadaan(pilihan.sumberId, i) === "konflik",
    );

  async function sahkan() {
    if (pilihan === null || julat === null || sedang) return;
    setSedang(true);
    setMesej(null);
    try {
      const hasil = await tempah(slug, locale, {
        sumberId: pilihan.sumberId,
        tarikh,
        mulaSlot: julat.mulaMinit,
        tamatSlot: julat.tamatMinit,
        tajuk,
      });
      if (hasil.ok) {
        kosongkan();
        setMesej({ jenis: "ok", teks: t(`tempah.pilih.berjaya.${hasil.status}`) });
      } else {
        // Keep the selection. A clash marks the cells that overlap it; the page has been refreshed with the new bookings.
        setBertembung(hasil.bertindih ?? null);
        setMesej({ jenis: "ralat", teks: t(hasil.ralat, { ...hasil.param }) });
      }
    } catch {
      setMesej({ jenis: "ralat", teks: t("tempah.pilih.gagalUmum") });
    } finally {
      setSedang(false);
    }
  }

  const interaksi: Interaksi = {
    keadaan,
    ketuk,
    label: (nama, masa, teksKeadaan) => t("tempah.pilih.labelSel", { sumber: nama, masa, keadaan: teksKeadaan }),
    teksTerpilih: t("tempah.pilih.terpilih"),
    teksKonflik: t("tempah.pilih.konflik"),
  };

  return (
    <>
      <GridSlot
        sumber={sumber}
        baris={baris}
        kosong={null}
        lihatNama={lihatNama}
        teks={teksGrid(t)}
        interaksi={interaksi}
      />
      <BarTempah
        julat={
          pilihan === null || julat === null
            ? null
            : {
                sumber: sumber[kolom.get(pilihan.sumberId) ?? -1]?.nama ?? "",
                masaMula: julat.masaMula,
                masaTamat: julat.masaTamat,
              }
        }
        tajuk={tajuk}
        panjangTajukMaks={panjangTajukMaks}
        sedang={sedang}
        konflik={konflik}
        mesej={mesej}
        onTajuk={setTajuk}
        onSahkan={sahkan}
        onKosongkan={kosongkan}
      />
    </>
  );
}
