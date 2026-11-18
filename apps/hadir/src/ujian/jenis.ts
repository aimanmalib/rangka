// Types of the operation runner (`servis.ts`): the outcomes, the rows, and the `PelaksanaHadir` interface that the real
// services (tasks 10 to 12) and the in-memory test implementation both satisfy.
// Outcome names are the names of the design: `ok`, `sudahHadir`, `sesiDitutup`, `belumMula`, `kodSalah`, `terkunci { saat }`,
// `tidakDijumpai`, and `bukanAhli` (the runner's name for the `RalatAkses` of a non-member; an adapter maps the throw to it).
// An expired code and a wrong code are both `kodSalah` (R7: the error never says which).

import type { StatusKehadiranDb } from "../db/skema";
import type { TetapanHadir } from "../tetapan/skema";
import type { Ahli } from "./penjana";

export type HasilDaftar =
  | { jenis: "ok"; pada: number; status: StatusKehadiranDb; dijangka: boolean }
  | { jenis: "sudahHadir"; pada: number }
  | { jenis: "sesiDitutup" }
  | { jenis: "belumMula" }
  | { jenis: "tidakDijumpai" }
  | { jenis: "kodSalah" }
  | { jenis: "terkunci"; saat: number }
  | { jenis: "bukanAhli" };

export type HasilTutup =
  | { jenis: "ok" }
  | { jenis: "sesiDitutup" }
  | { jenis: "tidakDijumpai" }
  | { jenis: "bukanAhli" };

/** Manual mark (R10). `sudahLepas`: the sesi closed more than `hariTandaManual` days ago. `bukanAhli`: the person is not a member. */
export type HasilTanda =
  | { jenis: "ok"; pada: number; status: StatusKehadiranDb; dijangka: boolean }
  | { jenis: "sudahHadir"; pada: number }
  | { jenis: "belumMula" }
  | { jenis: "sudahLepas" }
  | { jenis: "tidakDijumpai" }
  | { jenis: "bukanAhli" };

export type HasilMasa = { jenis: "masa"; sekarang: number };

export type HasilLangkah = HasilDaftar | HasilTutup | HasilTanda | HasilMasa;

/** One kehadiran row as the runner compares it. */
export interface BarisKehadiran {
  penggunaId: string;
  status: StatusKehadiranDb;
  pada: number;
  dijangka: boolean;
  manual: boolean;
  ditandaOleh: string | null;
}

export interface KodTersimpan {
  tetingkap: number;
  kod: string;
}

/** A sesi to open before the first operation. `mula` may lie after the starting clock (the sesi has not begun). */
export interface SesiAwal {
  id: string;
  pembukaId: string;
  mula: number;
  panjangMinit: number;
  jangkaanIds: string[];
}

export interface ParamBuka extends SesiAwal {
  /** The six copied values come from here, as `bukaSesi` copies them. */
  setelan: TetapanHadir;
}

/**
 * What the runner needs from an implementation. The clock belongs to the implementation: the runner moves it with
 * `majuMasa` and the implementation uses it as `sekarang` in every call.
 */
export interface PelaksanaHadir {
  buka(p: ParamBuka): Promise<void>;
  /** Manual close by the opener. */
  tutup(p: { sesiId: string; aktorId: string }): Promise<HasilTutup>;
  daftar(p: { sesiId: string; aktorId: string; kod: string }): Promise<HasilDaftar>;
  /** Manual mark of `sasaranId` by `aktorId` (the opener). */
  tandaManual(p: { sesiId: string; aktorId: string; sasaranId: string }): Promise<HasilTanda>;
  senaraiKehadiran(sesiId: string): Promise<BarisKehadiran[]>;
  /** The stored codes of a sesi, read only: never creates one. Empty once the sesi is closed. */
  kodTersimpan(sesiId: string): Promise<KodTersimpan[]>;
  /** What the projector endpoint would show now: the code of the current window, created if missing. `null` when the sesi is not open. */
  tunjukKod(sesiId: string): Promise<string | null>;
  majuMasa(sekarang: number): Promise<void>;
}

/** Everything a run needs besides the operations. */
export interface PilihanJalan {
  /** Copied onto every sesi; `hariTandaManual` is read at mark time. */
  setelan: TetapanHadir;
  /** The clock at the start, epoch ms. */
  mula: number;
  /** Members of the organisation. */
  orang: Ahli[];
  /** A user who is not a member. */
  orangLuarId: string;
  sesi: SesiAwal[];
}
