// Rows and CSV text of the attendance report export (R13, R14). Pure: no DB, no React, no clock reads. Labels are passed
// in (`TeksCsvHadir`), so no wording lives here. Local times come from `bacaanTempatan` in the organisation zone.
// Three kinds of rows, which are the format itself: per sesi, per person, per kehadiran. The shared `janaCsv` guards and
// quotes the cells. No row ever holds a kod: the inputs have no such field.

import { bacaanTempatan, type JenisTempoh, janaCsv, type NilaiSel } from "@rangka/teras";
import type { BarisOrangLaporan, BarisSesiLaporan } from "./laporan";
import { type JenisSesiLabel, labelJenis } from "./senarai";
import type { StatusKehadiran } from "./status";

export const jenisBaris = ["sesi", "orang", "kehadiran"] as const;
export type JenisBaris = (typeof jenisBaris)[number];

/** The row kind of a query value; missing or unknown → `sesi`. */
export function barisDipilih(nilai: string | null | undefined): JenisBaris {
  return jenisBaris.find((j) => j === nilai) ?? "sesi";
}

/** Path of the download. A plain link, so the locale prefix is written here (no router link, no prefetch). */
export function pautanCsvHadir(
  locale: string,
  slug: string,
  jenis: JenisTempoh,
  tarikh: string,
  baris: JenisBaris,
): string {
  const q = new URLSearchParams({ tempoh: jenis, tarikh, baris });
  return `/${encodeURIComponent(locale)}/o/${encodeURIComponent(slug)}/laporan/csv?${q.toString()}`;
}

export interface BarisSesiEksport extends BarisSesiLaporan {
  /** End instant; `null` while the sesi is not final. */
  tamat: number | null;
}

export interface BarisOrangEksport extends BarisOrangLaporan {
  nama: string;
}

export type StatusEksport = StatusKehadiran | "tidakHadir";

export interface BarisKehadiranEksport {
  sesiId: string;
  mula: number;
  tajuk: string;
  jenis: string;
  muktamad: boolean;
  penggunaId: string;
  nama: string;
  status: StatusEksport;
  /** Check-in instant; `null` for an absent person. */
  pada: number | null;
  /** On the expected list at the moment of the check-in; `true` for an absent person. */
  dijangka: boolean;
  manual: boolean;
}

/** One kehadiran record as stored (no kod, no counter). */
export interface RekodKehadiranMentah {
  penggunaId: string;
  status: StatusKehadiran;
  pada: number;
  dijangka: boolean;
  manual: boolean;
}

export interface DataKehadiranSesi {
  jangkaan: readonly string[];
  /** In check-in order; the first row of a person counts. */
  kehadiran: readonly RekodKehadiranMentah[];
}

export type DataEksport =
  | { baris: "sesi"; rows: readonly BarisSesiEksport[] }
  | { baris: "orang"; rows: readonly BarisOrangEksport[] }
  | { baris: "kehadiran"; rows: readonly BarisKehadiranEksport[] };

export interface TeksCsvHadir {
  locale: string;
  /** IANA zone of the organisation. */
  zon: string;
  jenisSesi: readonly JenisSesiLabel[];
  /** Header labels in column order, per row kind. */
  kepala: Readonly<Record<JenisBaris, readonly string[]>>;
  muktamad: string;
  belumMuktamad: string;
  ya: string;
  status: Readonly<Record<StatusEksport, string>>;
  peserta: { dijangka: string; tambahan: string };
}

/** End of a sesi for the file: the stored end of a closed one, the planned end of one that ran out, `null` when not final. */
export function tamatLaporan(
  s: { status: "dibuka" | "ditutup"; mula: number; panjangMinit: number; tamat: number | null },
  muktamad: boolean,
): number | null {
  if (!muktamad) return null;
  return s.status === "ditutup" && s.tamat !== null ? s.tamat : s.mula + s.panjangMinit * 60_000;
}

/**
 * One row per kehadiran record and, for a FINAL sesi only, one row per expected person without a record (absent).
 * Sesi keep the order given; inside a sesi rows are ordered by name, then user id.
 */
export function barisKehadiranEksport(
  sesi: readonly BarisSesiLaporan[],
  data: ReadonlyMap<string, DataKehadiranSesi>,
  nama: ReadonlyMap<string, string>,
): BarisKehadiranEksport[] {
  const hasil: BarisKehadiranEksport[] = [];
  for (const s of sesi) {
    const d = data.get(s.sesiId);
    const asas = { sesiId: s.sesiId, mula: s.mula, tajuk: s.tajuk, jenis: s.jenis, muktamad: s.muktamad };
    const baris: BarisKehadiranEksport[] = [];
    const ada = new Set<string>();
    for (const r of d?.kehadiran ?? []) {
      if (ada.has(r.penggunaId)) continue;
      ada.add(r.penggunaId);
      baris.push({
        ...asas,
        penggunaId: r.penggunaId,
        nama: nama.get(r.penggunaId) ?? "",
        status: r.status,
        pada: r.pada,
        dijangka: r.dijangka,
        manual: r.manual,
      });
    }
    if (s.muktamad) {
      for (const id of new Set(d?.jangkaan ?? [])) {
        if (ada.has(id)) continue;
        baris.push({
          ...asas,
          penggunaId: id,
          nama: nama.get(id) ?? "",
          status: "tidakHadir",
          pada: null,
          dijangka: true,
          manual: false,
        });
      }
    }
    baris.sort((a, b) => a.nama.localeCompare(b.nama) || (a.penggunaId < b.penggunaId ? -1 : 1));
    hasil.push(...baris);
  }
  return hasil;
}

const dua = (n: number) => String(n).padStart(2, "0");

/** `HH:mm` of minutes since local midnight. */
function jam(minitHari: number): string {
  return `${dua(Math.floor(minitHari / 60))}:${dua(minitHari % 60)}`;
}

/** Percentage with one decimal and a point, whatever the locale (a spreadsheet reads it as a number); empty for `null`. */
function selPeratus(peratus: number | null): string | null {
  return peratus === null ? null : peratus.toFixed(1);
}

function cellSesi(b: BarisSesiEksport, t: TeksCsvHadir): NilaiSel[] {
  const mula = bacaanTempatan(t.zon, b.mula);
  return [
    mula.tarikh,
    jam(mula.minitHari),
    b.tamat === null ? null : jam(bacaanTempatan(t.zon, b.tamat).minitHari),
    b.tajuk,
    labelJenis(t.jenisSesi, b.jenis, t.locale),
    b.muktamad ? t.muktamad : t.belumMuktamad,
    b.y,
    b.hadir,
    b.lewat,
    b.tidakHadir,
    b.tambahan,
    // Not final, or nobody expected: no percentage (never 0 or 100).
    b.muktamad ? selPeratus(b.peratus) : null,
  ];
}

function cellOrang(b: BarisOrangEksport): NilaiSel[] {
  return [b.nama, b.dijangka, b.hadirJumlah, selPeratus(b.peratus), b.belumMuktamad];
}

function cellKehadiran(b: BarisKehadiranEksport, t: TeksCsvHadir): NilaiSel[] {
  const mula = bacaanTempatan(t.zon, b.mula);
  let pada: string | null = null;
  if (b.pada !== null) {
    const p = bacaanTempatan(t.zon, b.pada);
    pada = p.tarikh === mula.tarikh ? jam(p.minitHari) : `${p.tarikh} ${jam(p.minitHari)}`;
  }
  return [
    mula.tarikh,
    jam(mula.minitHari),
    b.tajuk,
    labelJenis(t.jenisSesi, b.jenis, t.locale),
    b.nama,
    t.status[b.status],
    pada,
    b.dijangka ? t.peserta.dijangka : t.peserta.tambahan,
    b.manual ? t.ya : null,
    b.muktamad ? t.muktamad : t.belumMuktamad,
  ];
}

/** The CSV document of one row kind: BOM, header row, data rows (shared `janaCsv`). */
export function csvLaporanHadir(data: DataEksport, t: TeksCsvHadir): string {
  const kepala = t.kepala[data.baris];
  if (data.baris === "sesi")
    return janaCsv(
      kepala,
      data.rows.map((b) => cellSesi(b, t)),
    );
  if (data.baris === "orang") return janaCsv(kepala, data.rows.map(cellOrang));
  return janaCsv(
    kepala,
    data.rows.map((b) => cellKehadiran(b, t)),
  );
}
