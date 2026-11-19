// What the projector page shows and when it polls (R9). Pure: no DOM, no clock. Times are parameters, measured by the
// client with `performance.now()` (never a wall clock), so a browser with a wrong clock cannot show a kod as valid.

import { paparanKod } from "./paparan";

/** The live count of the payload. Plain numbers, no names. */
export interface KiraanKlien {
  x: number;
  y: number;
  tambahan: number;
}

/** The JSON the projector endpoint sends, as the client uses it. Closed and not started carry no `kod` field. */
export type DenyutKlien =
  | { keadaan: "dibuka"; tetingkap: number; bakiMs: number; saatDenyut: number; kod: string; kiraan: KiraanKlien }
  | { keadaan: "ditutup"; sebab: "manual" | "tamat" | "belumMula"; kiraan: KiraanKlien };

const adalahObjek = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const bulatTakNegatif = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

function bacaKiraan(v: unknown): KiraanKlien | null {
  if (!adalahObjek(v)) return null;
  const { x, y, tambahan } = v;
  return bulatTakNegatif(x) && bulatTakNegatif(y) && bulatTakNegatif(tambahan) ? { x, y, tambahan } : null;
}

/**
 * Checks the body of a poll answer. Anything that is not the documented shape gives `null`, which the page treats as a
 * failed poll, so a proxy error page or a half-written body never shows a kod. The kod must be digits only.
 */
export function bacaDenyutKlien(mentah: unknown): DenyutKlien | null {
  if (!adalahObjek(mentah)) return null;
  const kiraan = bacaKiraan(mentah.kiraan);
  if (kiraan === null) return null;
  if (mentah.keadaan === "ditutup") {
    const { sebab } = mentah;
    return sebab === "manual" || sebab === "tamat" || sebab === "belumMula"
      ? { keadaan: "ditutup", sebab, kiraan }
      : null;
  }
  if (mentah.keadaan !== "dibuka") return null;
  const { tetingkap, bakiMs, saatDenyut, kod } = mentah;
  if (!bulatTakNegatif(tetingkap) || typeof bakiMs !== "number" || !(bakiMs > 0) || !Number.isFinite(bakiMs))
    return null;
  if (typeof saatDenyut !== "number" || !(saatDenyut > 0) || !Number.isFinite(saatDenyut)) return null;
  if (typeof kod !== "string" || !/^[0-9]+$/.test(kod)) return null;
  return { keadaan: "dibuka", tetingkap, bakiMs, saatDenyut, kod, kiraan };
}

export type JenisPapan = "memuat" | "semasa" | "tidakTerkini" | "menunggu" | "belumMula" | "ditutup";

export interface PaparanPapan {
  jenis: JenisPapan;
  /** Only when `jenis` is `semasa`. */
  kod?: string;
  /** Milliseconds left in the window, only when `jenis` is `semasa`. */
  bakiMs?: number;
  /** Whole seconds left (rounded up), only when `jenis` is `semasa`. */
  saat?: number;
  /** The last count received, or `null` before the first answer. Kept while not current. */
  kiraan: KiraanKlien | null;
}

export interface InputPapan {
  /** The last good answer, or `null` before any. */
  denyut: DenyutKlien | null;
  /** The last poll failed (network, status or body). */
  gagal: boolean;
  /** Milliseconds since the request of `denyut` was sent. */
  berlaluMs: number;
}

/** A sesi that is over for good: polling stops. A sesi not started yet is not final. */
export const sudahTutup = (d: DenyutKlien | null): boolean =>
  d !== null && d.keadaan === "ditutup" && d.sebab !== "belumMula";

/**
 * The state of the page. The kod is shown only while the last answer is open, no poll has failed since, and the
 * countdown is above 0. A closed sesi stays closed whatever happens later. The last count is always kept.
 */
export function keadaanPapan(i: InputPapan): PaparanPapan {
  const kiraan = i.denyut?.kiraan ?? null;
  const d = i.denyut;
  if (d === null) return { jenis: i.gagal ? "tidakTerkini" : "memuat", kiraan };
  if (sudahTutup(d)) return { jenis: "ditutup", kiraan };
  if (d.keadaan === "ditutup") return { jenis: i.gagal ? "tidakTerkini" : "belumMula", kiraan };
  const p = paparanKod(d.bakiMs, i.berlaluMs, i.gagal);
  if (p.jenis === "tunjuk") return { jenis: "semasa", kod: d.kod, bakiMs: p.bakiMs, saat: p.saat, kiraan };
  return { jenis: p.sebab === "gagal" ? "tidakTerkini" : "menunggu", kiraan };
}

export interface InputPoll {
  denyut: DenyutKlien | null;
  gagal: boolean;
  /** A request is in flight. */
  sedangPoll: boolean;
  berlaluMs: number;
  /** Milliseconds since the last request was sent. */
  sejakPollMs: number;
  selangMs: number;
}

/**
 * Whether to send a poll now: never while one is in flight or after the sesi is closed; when the interval has passed
 * (this also retries after a failure); and at once when the countdown of a current kod has reached 0.
 */
export function perluPoll(i: InputPoll): boolean {
  if (i.sedangPoll || sudahTutup(i.denyut)) return false;
  if (i.sejakPollMs >= i.selangMs) return true;
  const d = i.denyut;
  return d !== null && d.keadaan === "dibuka" && !i.gagal && !(d.bakiMs - i.berlaluMs > 0);
}

/** Share of the window left, 0 to 1, for the countdown bar. A bad length gives 0. */
export function bahagianBaki(bakiMs: number, putaranMs: number): number {
  if (!(putaranMs > 0) || !Number.isFinite(bakiMs)) return 0;
  return Math.min(1, Math.max(0, bakiMs / putaranMs));
}
