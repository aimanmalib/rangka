// Result shape and error helpers shared by the Tempah services.
// Services return values, never throw for expected failures. The one exception is `RalatAkses` from teras.

/** Values that fill the placeholders of a `ralat.*` message, for example `{ had: 120 }`. */
export type ParamRalat = Readonly<Record<string, string | number>>;

/** A failed service call: `ralat` is a `ralat.*` message key, never display text. */
export interface Gagal {
  ok: false;
  ralat: string;
  param?: ParamRalat;
}

export function gagal(ralat: string, param?: ParamRalat): Gagal {
  return param === undefined ? { ok: false, ralat } : { ok: false, ralat, param };
}

/** Message and driver code of an error and of every cause (drizzle wraps the driver error). */
function teksRalat(ralat: unknown): string {
  const bahagian: string[] = [];
  const dilihat = new Set<unknown>();
  for (let e: unknown = ralat; e instanceof Error && !dilihat.has(e); e = e.cause) {
    dilihat.add(e);
    bahagian.push(e.message);
    const kod = (e as { code?: unknown }).code;
    if (typeof kod === "string") bahagian.push(kod);
  }
  return bahagian.join(" | ");
}

/** True when the overlap trigger of migration 0001 refused a write. */
export function adalahRalatBertindih(ralat: unknown): boolean {
  return teksRalat(ralat).includes("ralat.tempah.bertindih");
}

/** True when SQLite gave up waiting for the write lock. */
export function adalahRalatSibuk(ralat: unknown): boolean {
  const teks = teksRalat(ralat);
  return teks.includes("SQLITE_BUSY") || teks.includes("database is locked");
}
