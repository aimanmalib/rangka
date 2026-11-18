// Validation of a status-change request coming from the browser (R9). Pure: no DB, no clock reads.
// Everything the client sends is untrusted. This checks shape only; the legal edges, the role and the
// not-started rule stay in `ubahStatus`.

import { panjangAksara } from "@rangka/teras";

/** The statuses a user can ask for. `menunggu` is only ever the starting point, so it is not a target. */
export const sasaranStatus = ["diluluskan", "ditolak", "dibatalkan"] as const;
export type SasaranStatus = (typeof sasaranStatus)[number];

export interface InputStatus {
  id: string;
  ke: SasaranStatus;
  /** Trimmed; `null` when empty or when the target is not `ditolak`. */
  sebab: string | null;
}

export type HasilInputStatus =
  | { ok: true; nilai: InputStatus }
  | { ok: false; kunci: string; param?: Readonly<Record<string, number>> };

const PANJANG_ID_MAKS = 100;
const SLUG_SAH = /^[a-z0-9-]{3,40}$/;

/** Same rule as skeleton R3: a-z, 0-9 and "-", 3 to 40 characters. */
export function slugSah(slug: unknown): slug is string {
  return typeof slug === "string" && SLUG_SAH.test(slug);
}

function adalahSasaran(nilai: unknown): nilai is SasaranStatus {
  return typeof nilai === "string" && (sasaranStatus as readonly string[]).includes(nilai);
}

/** Shape check of a status-change request. `panjangSebabMaks` comes from config, never from the client. */
export function semakInputStatus(mentah: unknown, panjangSebabMaks: number): HasilInputStatus {
  if (typeof mentah !== "object" || mentah === null) return { ok: false, kunci: "ralat.tempah.tidakDijumpai" };
  const { id, ke, sebab } = mentah as Record<string, unknown>;

  if (typeof id !== "string" || id === "" || id.length > PANJANG_ID_MAKS) {
    return { ok: false, kunci: "ralat.tempah.tidakDijumpai" };
  }
  if (!adalahSasaran(ke)) return { ok: false, kunci: "ralat.tempah.status.tidakSah" };

  if (sebab !== undefined && sebab !== null && typeof sebab !== "string") {
    return { ok: false, kunci: "ralat.tempah.sebabPanjang", param: { had: panjangSebabMaks } };
  }
  const bersih = typeof sebab === "string" ? sebab.trim() : "";
  if (panjangAksara(bersih) > panjangSebabMaks) {
    return { ok: false, kunci: "ralat.tempah.sebabPanjang", param: { had: panjangSebabMaks } };
  }
  // A reason belongs to a rejection only.
  return { ok: true, nilai: { id, ke, sebab: ke === "ditolak" && bersih !== "" ? bersih : null } };
}
