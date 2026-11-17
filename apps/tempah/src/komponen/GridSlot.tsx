import { type BarisJadual, Jadual, type LajurJadual, TeksTersembunyi } from "@rangka/ui/komponen";
import type { ReactNode } from "react";
import type { BarisGrid, SelGrid } from "@/domain/paparan";
import type { KeadaanPilihan } from "@/domain/pilihan";
import s from "./gridSlot.module.css";

export interface TeksGrid {
  kapsyen: string;
  masa: string;
  labelSkrol: string;
  petunjukSkrol: string;
  kosong: string;
  ditempah: string;
  tidakBoleh: string;
  menunggu: string;
  /** Screen reader text of a continuation cell, e.g. "Continued: {tajuk}". */
  sambungan: (tajuk: string) => string;
}

/** Selection layer. Absent for a role that cannot book: the grid then has no buttons at all. */
export interface Interaksi {
  /** `null` outside the selection, `terpilih` inside it, `konflik` inside it but taken or clashing. */
  keadaan: (sumberId: string, indeks: number) => KeadaanPilihan | null;
  ketuk: (sumberId: string, indeks: number) => void;
  /** Accessible name of a free cell: resource, local time and the state word shown in the cell. */
  label: (nama: string, masa: string, teksKeadaan: string) => string;
  teksTerpilih: string;
  teksKonflik: string;
}

interface Props {
  sumber: readonly { id: string; nama: string }[];
  baris: readonly BarisGrid[];
  teks: TeksGrid;
  /** Shown instead of the grid when there are no rows. */
  kosong: ReactNode;
  /** The name under a title shows only when `lihatNama` is true (R10). */
  lihatNama: boolean;
  interaksi?: Interaksi;
}

interface PropsSel {
  sel: SelGrid;
  nama: string;
  masa: string;
  indeks: number;
  bersambung: boolean;
  teks: TeksGrid;
  lihatNama: boolean;
  interaksi: Interaksi | undefined;
}

function Penanda({ keadaan, teks }: { keadaan: KeadaanPilihan | null; teks: string }) {
  return keadaan === "konflik" ? <span className={s.penanda}>{teks}</span> : null;
}

/** The word shown in a free cell: Free, Selected or Clash. */
function teksBebas(keadaan: KeadaanPilihan | null, kosong: string, interaksi: Interaksi): string {
  if (keadaan === "terpilih") return interaksi.teksTerpilih;
  return keadaan === "konflik" ? interaksi.teksKonflik : kosong;
}

/** `bersambung`: the cell below belongs to the same booking, so the td hides the shared row border. */
function Sel({ sel, nama, masa, indeks, bersambung, teks, lihatNama, interaksi }: PropsSel) {
  const keadaan = interaksi?.keadaan(sel.sumberId, indeks) ?? null;
  const bentrok = keadaan === "konflik" ? s.bentrok : "";
  const dataSel = `${sel.sumberId}:${indeks}`;

  if (sel.keadaan === "bebas") {
    if (interaksi === undefined) {
      return (
        <span data-sel={dataSel} className={`${s.sel} ${s.bebas}`}>
          {teks.kosong}
        </span>
      );
    }
    const kata = teksBebas(keadaan, teks.kosong, interaksi);
    const kelas = [s.sel, s.bebas, s.butang, keadaan === "terpilih" ? s.terpilih : "", bentrok]
      .filter(Boolean)
      .join(" ");
    return (
      <button
        type="button"
        data-sel={dataSel}
        className={kelas}
        aria-pressed={keadaan !== null}
        aria-label={interaksi.label(nama, masa, kata)}
        onClick={() => interaksi.ketuk(sel.sumberId, indeks)}
      >
        {kata}
      </button>
    );
  }
  if (sel.keadaan === "tidakBoleh") {
    return (
      <span data-sel={dataSel} className={`${s.sel} ${s.tidakBoleh} ${bentrok}`}>
        {teks.tidakBoleh}
        <Penanda keadaan={keadaan} teks={interaksi?.teksKonflik ?? ""} />
      </span>
    );
  }
  const tajuk = sel.tajuk ?? teks.ditempah;
  const kelas = [s.sel, sel.menunggu ? s.tunggu : s.setuju, bersambung ? s.bersambung : "", bentrok]
    .filter(Boolean)
    .join(" ");
  if (sel.sambungan) {
    return (
      <span data-sel={dataSel} className={kelas}>
        <Penanda keadaan={keadaan} teks={interaksi?.teksKonflik ?? ""} />
        <TeksTersembunyi>{teks.sambungan(tajuk)}</TeksTersembunyi>
      </span>
    );
  }
  return (
    <span data-sel={dataSel} className={kelas}>
      <Penanda keadaan={keadaan} teks={interaksi?.teksKonflik ?? ""} />
      <span className={s.tajuk}>{tajuk}</span>
      {lihatNama && sel.penempah !== undefined && <span className={s.penempah}>{sel.penempah}</span>}
      {sel.menunggu && <span className={s.status}>{teks.menunggu}</span>}
    </span>
  );
}

/** Slot grid: rows = slots, columns = sumber. Built on the shared `Jadual` (sticky first column, own scroll region). */
export default function GridSlot({ sumber, baris, teks, kosong, lihatNama, interaksi }: Props) {
  const lajur: LajurJadual[] = [
    { kunci: "masa", label: teks.masa, nombor: true, tidakBalut: true, sembunyiLabel: true },
    ...sumber.map((r) => ({ kunci: `s-${r.id}`, label: r.nama })),
  ];
  const isi: BarisJadual[] = baris.map((b, i) => ({
    kunci: b.kunci,
    sel: {
      masa: <span className={`${s.sel} ${s.masa}`}>{b.masa}</span>,
      ...Object.fromEntries(
        b.sel.map((c, j) => [
          `s-${c.sumberId}`,
          <Sel
            key={c.sumberId}
            sel={c}
            nama={sumber[j]?.nama ?? ""}
            masa={b.masa}
            indeks={i}
            bersambung={baris[i + 1]?.sel[j]?.sambungan === true}
            teks={teks}
            lihatNama={lihatNama}
            interaksi={interaksi}
          />,
        ]),
      ),
    },
  }));

  return (
    <Jadual
      kelas={s.grid}
      kapsyen={teks.kapsyen}
      lajur={lajur}
      baris={isi}
      kosong={kosong}
      labelSkrol={teks.labelSkrol}
      petunjukSkrol={teks.petunjukSkrol}
    />
  );
}
