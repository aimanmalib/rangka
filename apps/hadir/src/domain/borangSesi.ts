// The open-a-sesi form (R2, R5): the raw form body to the values `bukaSesi` takes, and a service failure to the field it
// belongs to. Pure: no DB, no React. A body from a browser is untrusted, so reading never throws and never trusts a shape.

import { type ParamRalat, panjangAksara } from "@rangka/teras";

export const medanBuka = ["tajuk", "jenis", "panjang", "jangkaan", "umum"] as const;
export type MedanBuka = (typeof medanBuka)[number];

/** A translated-later error of the form: `kunci` is a message key, `param` fills its ICU arguments. */
export interface RalatBuka {
  medan: MedanBuka;
  kunci: string;
  param?: ParamRalat;
}

/** Message key of the form-level fallback. */
export const kunciGagalUmum = "hadir.buka.gagalUmum";

const petaMedan: Readonly<Record<string, MedanBuka>> = {
  "ralat.hadir.sesi.tajuk": "tajuk",
  "ralat.hadir.sesi.jenis": "jenis",
  "ralat.hadir.sesi.panjang": "panjang",
  "ralat.hadir.sesi.jangkaan": "jangkaan",
};

/** Keys shown at form level as they are: the busy text and the refusal text have their own translation. */
const kunciUmumSendiri: ReadonlySet<string> = new Set(["ralat.hadir.sibuk", "ralat.tiadaAkses"]);

/** The field a failure of `bukaSesi` belongs to; anything not tied to a field is a form-level error. */
export function petakanRalatBuka(g: { ralat: string; param?: ParamRalat }): RalatBuka {
  const medan = petaMedan[g.ralat];
  if (medan !== undefined)
    return g.param === undefined ? { medan, kunci: g.ralat } : { medan, kunci: g.ralat, param: g.param };
  return { medan: "umum", kunci: kunciUmumSendiri.has(g.ralat) ? g.ralat : kunciGagalUmum };
}

/** The first field with an error in page order (the one that gets focus), or null. */
export function medanPertama(ralat: readonly RalatBuka[]): MedanBuka | null {
  return medanBuka.find((m) => ralat.some((r) => r.medan === m)) ?? null;
}

/** The limits `bukaSesi` applies; the caller passes them from config so no number lives here. */
export interface HadBorangSesi {
  panjangTajukMaks: number;
  panjangSesi: { min: number; maks: number };
}

/**
 * Every field rule that can be checked without the DB, in page order, with the keys and ICU params `bukaSesi` uses.
 * Empty list: the form may go to the service, which stays the authority (type must be in settings, expected list).
 */
export function semakBorangSesi(
  b: Pick<BorangBersih, "tajuk" | "jenis" | "panjangMinit">,
  had: HadBorangSesi,
): RalatBuka[] {
  const ralat: RalatBuka[] = [];
  const tajuk = b.tajuk.trim();
  if (tajuk === "" || panjangAksara(tajuk) > had.panjangTajukMaks) {
    ralat.push({ medan: "tajuk", kunci: "ralat.hadir.sesi.tajuk", param: { had: had.panjangTajukMaks } });
  }
  if (b.jenis === "") ralat.push({ medan: "jenis", kunci: "ralat.hadir.sesi.jenis" });
  const min = Math.max(had.panjangSesi.min, 1);
  if (!Number.isSafeInteger(b.panjangMinit) || b.panjangMinit < min || b.panjangMinit > had.panjangSesi.maks) {
    ralat.push({ medan: "panjang", kunci: "ralat.hadir.sesi.panjang", param: { min, maks: had.panjangSesi.maks } });
  }
  return ralat;
}

export type PilihanBorang = { mod: "peranan"; peranan: string[] | undefined } | { mod: "pilihan"; pengguna: string[] };

export interface BorangBersih {
  tajuk: string;
  jenis: string;
  /** NaN when the text is not a plain whole number, so `bukaSesi` refuses it as `ralat.hadir.sesi.panjang`. */
  panjangMinit: number;
  jangkaan: PilihanBorang;
}

const teks = (n: unknown): string => (typeof n === "string" ? n : "");
const senaraiTeks = (n: unknown): string[] =>
  Array.isArray(n) ? n.filter((x): x is string => typeof x === "string") : [];

/** Read the form body. Garbage becomes values the service refuses with a field error; nothing here throws. */
export function bacaBorangSesi(mentah: unknown): BorangBersih {
  const b = typeof mentah === "object" && mentah !== null ? (mentah as Record<string, unknown>) : {};
  const panjang = teks(b.panjang).trim();
  const jangkaan: PilihanBorang =
    b.mod === "pilihan"
      ? { mod: "pilihan", pengguna: senaraiTeks(b.pengguna) }
      : { mod: "peranan", peranan: Array.isArray(b.peranan) ? senaraiTeks(b.peranan) : undefined };
  return {
    tajuk: teks(b.tajuk),
    jenis: teks(b.jenis),
    panjangMinit: /^\d{1,6}$/.test(panjang) ? Number(panjang) : Number.NaN,
    jangkaan,
  };
}
