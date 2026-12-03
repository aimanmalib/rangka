// View model of the day grid page (R5, R8). Pure: no DB, no React, no clock reads (today is a parameter).

import { satuNilai, tambahHari, tarikhDiZon, tarikhSah } from "@rangka/teras";
import { bertindih } from "./bertindih";
import { hariBuka, hariBukaPertama, type WaktuOperasiHari } from "./hariBuka";
import { janaSlot, type KeadaanSlot, keadaanSlot, type ParamSlot, type Slot } from "./slot";

/** `?tarikh` if it is a real date within today … today + `hariKeHadapan`, otherwise today. */
export function tarikhDipilih(param: string | string[] | undefined, hariIni: string, hariKeHadapan: number): string {
  const nilai = satuNilai(param);
  if (nilai === undefined || !tarikhSah(nilai)) return hariIni;
  if (nilai < hariIni || nilai > tambahHari(hariIni, hariKeHadapan)) return hariIni;
  return nilai;
}

export type SebabLompat = "tutup" | "berlalu";
export type HasilTarikhAwal =
  | { tarikh: string; dilompat: false }
  | { tarikh: string; dilompat: true; sebab: SebabLompat };

/**
 * The date the day grid opens on. A valid `?tarikh` inside today … today + `hariKeHadapan` is the visitor's choice and is
 * kept, even when that day is closed (the grid then says so). With no valid `?tarikh`: today when it is open and still
 * has a slot that can be booked (`masihAdaSlot`, computed by the caller from today's slots); when today is closed, the
 * first open date within the days-ahead window (`dilompat` true, `sebab` "tutup"); when today is open but nothing is left
 * to book, the first open date after today within the window (`sebab` "berlalu"); when no such day exists, today.
 */
export function tarikhAwal(
  param: string | string[] | undefined,
  hariIni: string,
  hariKeHadapan: number,
  waktuOperasi: WaktuOperasiHari,
  masihAdaSlot: boolean,
): HasilTarikhAwal {
  const nilai = satuNilai(param);
  const dipilih = nilai !== undefined && tarikhSah(nilai) && tarikhDipilih(nilai, hariIni, hariKeHadapan) === nilai;
  if (dipilih) return { tarikh: nilai, dilompat: false };
  const terbuka = hariBuka(hariIni, waktuOperasi);
  if (terbuka && masihAdaSlot) return { tarikh: hariIni, dilompat: false };
  const buka = terbuka
    ? hariBukaPertama(tambahHari(hariIni, 1), waktuOperasi, hariKeHadapan - 1)
    : hariBukaPertama(hariIni, waktuOperasi, hariKeHadapan);
  if (buka === null) return { tarikh: hariIni, dilompat: false };
  return { tarikh: buka, dilompat: true, sebab: terbuka ? "berlalu" : "tutup" };
}

/**
 * The date the day grid opens on for a visitor at the instant `sekarang`: `tarikhAwal` with today's slots from `janaSlot`.
 * The day grid page and the demo clone (day 0 of a copy) both call this, so the rule exists once.
 */
export function tarikhGridDibuka(p: {
  sekarang: Date;
  zon: string;
  waktuOperasi: ParamSlot["waktuOperasi"];
  panjangSlotMinit: number;
  hariKeHadapan: number;
  param?: string | string[] | undefined;
}): HasilTarikhAwal {
  const hariIni = tarikhDiZon(p.sekarang, p.zon);
  const slotHariIni = janaSlot({
    tarikh: hariIni,
    zon: p.zon,
    waktuOperasi: p.waktuOperasi,
    panjangSlotMinit: p.panjangSlotMinit,
    hariKeHadapan: p.hariKeHadapan,
    sekarang: p.sekarang,
  });
  return tarikhAwal(
    p.param,
    hariIni,
    p.hariKeHadapan,
    p.waktuOperasi,
    slotHariIni.some((s) => s.boleh),
  );
}

/** Every bookable date for the strip: today, then one per day up to the days-ahead setting. */
export function senaraiTarikh(hariIni: string, hariKeHadapan: number): string[] {
  return Array.from({ length: hariKeHadapan + 1 }, (_, i) => tambahHari(hariIni, i));
}

/** `?jenis` if it names a type from the settings, otherwise `undefined` (no filter). */
export function jenisDipilih(
  param: string | string[] | undefined,
  jenisSumber: readonly { kunci: string }[],
): string | undefined {
  const nilai = satuNilai(param);
  return jenisSumber.some((j) => j.kunci === nilai) ? nilai : undefined;
}

/** Path of a day view inside one organisation. The locale prefix is added by the router link. */
export function pautanHari(slug: string, pilihan: { tarikh?: string; jenis?: string; sumber?: string }): string {
  const q = new URLSearchParams();
  if (pilihan.tarikh !== undefined) q.set("tarikh", pilihan.tarikh);
  if (pilihan.jenis !== undefined) q.set("jenis", pilihan.jenis);
  if (pilihan.sumber !== undefined) q.set("sumber", pilihan.sumber);
  const hujung = q.toString();
  return `/o/${encodeURIComponent(slug)}${hujung === "" ? "" : `?${hujung}`}`;
}

/** "HH:MM" of minutes since local midnight. */
export function formatMinit(minit: number): string {
  const dua = (n: number) => String(n).padStart(2, "0");
  return `${dua(Math.floor(minit / 60) % 24)}:${dua(minit % 60)}`;
}

function msTarikh(tarikh: string): number {
  return Date.parse(`${tarikh}T00:00:00Z`);
}

/** Long date in the user's locale. A calendar date has no zone, so the format uses UTC. */
export function tarikhPanjang(locale: string, tarikh: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(msTarikh(tarikh));
}

/** Short weekday and day number for a date strip item. */
export function tarikhRingkas(locale: string, tarikh: string): { hari: string; nombor: string } {
  const f = (pilihan: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...pilihan, timeZone: "UTC" }).format(msTarikh(tarikh));
  return { hari: f({ weekday: "short" }), nombor: f({ day: "numeric" }) };
}

/** One grid cell: a slot of one sumber. */
export interface SelGrid {
  sumberId: string;
  keadaan: KeadaanSlot;
  /** Title of the blocking tempahan, only when taken; `null` when it has none (or the cell is not taken). */
  tajuk: string | null;
  /** True when the blocking tempahan is still waiting for approval. */
  menunggu: boolean;
  /** Id of the blocking tempahan; `null` when the cell is not taken. */
  tempahanId: string | null;
  /** Booker's name. Present only when the service sent one (pentadbir and staf); the key is absent otherwise. */
  penempah?: string;
  /** True when the cell above (previous slot, same sumber) is taken by the same tempahan. */
  sambungan: boolean;
}

export interface BarisGrid {
  /** Slot start as a UTC instant: stable and unique within the day. */
  kunci: string;
  /** Local start time, "HH:MM". */
  masa: string;
  /** Local end time, "HH:MM". */
  masaTamat: string;
  /** Slot start and end as UTC instants. */
  mula: number;
  tamat: number;
  /** Local start and end as minutes since local midnight (what a booking request carries). */
  mulaMinit: number;
  tamatMinit: number;
  sel: SelGrid[];
}

/** The part of a blocking tempahan the grid needs. */
export interface TempahanGrid {
  id: string;
  sumber_id: string;
  mula: number;
  tamat: number;
  tajuk: string | null;
  status: string;
  penempah?: string;
}

/** Rows = slots, cells = sumber in the given order. `tempahan` holds blocking rows only. */
export function binaGrid(
  slot: readonly Slot[],
  sumberIds: readonly string[],
  tempahan: readonly TempahanGrid[],
): BarisGrid[] {
  const ikutSumber = new Map<string, TempahanGrid[]>(sumberIds.map((id) => [id, []]));
  for (const t of tempahan) ikutSumber.get(t.sumber_id)?.push(t);

  return slot.map((sl, i) => ({
    kunci: String(sl.mula),
    masa: formatMinit(sl.mulaMinit),
    masaTamat: formatMinit(sl.tamatMinit),
    mula: sl.mula,
    tamat: sl.tamat,
    mulaMinit: sl.mulaMinit,
    tamatMinit: sl.tamatMinit,
    sel: sumberIds.map((sumberId): SelGrid => {
      const senarai = ikutSumber.get(sumberId) ?? [];
      const keadaan = keadaanSlot(sl, senarai);
      const ambil = keadaan === "diambil" ? senarai.find((t) => bertindih(sl, t)) : undefined;
      const tajuk = ambil?.tajuk?.trim() ?? "";
      const tempahanId = ambil?.id ?? null;
      const atas = i === 0 ? undefined : slot[i - 1];
      const sambungan =
        tempahanId !== null && atas !== undefined && senarai.some((t) => t.id === tempahanId && bertindih(atas, t));
      return {
        sumberId,
        keadaan,
        tajuk: tajuk === "" ? null : tajuk,
        menunggu: ambil?.status === "menunggu",
        tempahanId,
        sambungan,
        ...(ambil?.penempah === undefined ? {} : { penempah: ambil.penempah }),
      };
    }),
  }));
}
