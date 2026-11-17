import { type BarisJadual, Jadual, type LajurJadual } from "@rangka/ui/komponen";
import type { ReactNode } from "react";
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
}

interface Props {
  sumber: readonly { id: string; nama: string }[];
  baris: readonly BarisGrid[];
  teks: TeksGrid;
  /** Shown instead of the grid when there are no rows. */
  kosong: ReactNode;
}

function Sel({ sel, teks }: { sel: SelGrid; teks: TeksGrid }) {
  if (sel.keadaan === "bebas") return <span className={`${s.sel} ${s.bebas}`}>{teks.kosong}</span>;
  if (sel.keadaan === "tidakBoleh") return <span className={`${s.sel} ${s.tidakBoleh}`}>{teks.tidakBoleh}</span>;
  return (
    <span className={`${s.sel} ${s.diambil}`}>
      <span className={s.tajuk}>{sel.tajuk ?? teks.ditempah}</span>
      {sel.menunggu && <span className={s.status}>{teks.menunggu}</span>}
    </span>
  );
}

/** Slot grid: rows = slots, columns = sumber. Built on the shared `Jadual` (sticky first column, own scroll region). */
export default function GridSlot({ sumber, baris, teks, kosong }: Props) {
  const lajur: LajurJadual[] = [
    { kunci: "masa", label: teks.masa, nombor: true, tidakBalut: true },
    ...sumber.map((r) => ({ kunci: `s-${r.id}`, label: r.nama })),
  ];
  const isi: BarisJadual[] = baris.map((b) => ({
    kunci: b.kunci,
    sel: {
      masa: <span className={`${s.sel} ${s.masa}`}>{b.masa}</span>,
      ...Object.fromEntries(b.sel.map((c) => [`s-${c.sumberId}`, <Sel key={c.sumberId} sel={c} teks={teks} />])),
    },
  }));

  return (
    <Jadual
      kapsyen={teks.kapsyen}
      lajur={lajur}
      baris={isi}
      kosong={kosong}
      labelSkrol={teks.labelSkrol}
      petunjukSkrol={teks.petunjukSkrol}
    />
  );
}
