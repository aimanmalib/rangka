import { type BarisJadual, Jadual, type LajurJadual, TeksTersembunyi } from "@rangka/ui/komponen";
import type { ReactNode } from "react";
import type { Kebenaran } from "@/domain/izin";
import type { BarisGrid, SelGrid } from "@/domain/paparan";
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

interface Props {
  sumber: readonly { id: string; nama: string }[];
  baris: readonly BarisGrid[];
  teks: TeksGrid;
  /** Shown instead of the grid when there are no rows. */
  kosong: ReactNode;
  /** What the signed-in role may do. The name under a title shows only when `lihatNama` is true. */
  kebenaran: Kebenaran;
}

/** `bersambung`: the cell below belongs to the same booking, so the td hides the shared row border. */
function Sel({
  sel,
  bersambung,
  teks,
  lihatNama,
}: {
  sel: SelGrid;
  bersambung: boolean;
  teks: TeksGrid;
  lihatNama: boolean;
}) {
  if (sel.keadaan === "bebas") return <span className={`${s.sel} ${s.bebas}`}>{teks.kosong}</span>;
  if (sel.keadaan === "tidakBoleh") return <span className={`${s.sel} ${s.tidakBoleh}`}>{teks.tidakBoleh}</span>;
  const tajuk = sel.tajuk ?? teks.ditempah;
  const kelas = [s.sel, sel.menunggu ? s.tunggu : s.setuju, bersambung ? s.bersambung : ""].filter(Boolean).join(" ");
  if (sel.sambungan) {
    return (
      <span className={kelas}>
        <TeksTersembunyi>{teks.sambungan(tajuk)}</TeksTersembunyi>
      </span>
    );
  }
  return (
    <span className={kelas}>
      <span className={s.tajuk}>{tajuk}</span>
      {lihatNama && sel.penempah !== undefined && <span className={s.penempah}>{sel.penempah}</span>}
      {sel.menunggu && <span className={s.status}>{teks.menunggu}</span>}
    </span>
  );
}

/** Slot grid: rows = slots, columns = sumber. Built on the shared `Jadual` (sticky first column, own scroll region). */
export default function GridSlot({ sumber, baris, teks, kosong, kebenaran }: Props) {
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
            bersambung={baris[i + 1]?.sel[j]?.sambungan === true}
            teks={teks}
            lihatNama={kebenaran.lihatNama}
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
