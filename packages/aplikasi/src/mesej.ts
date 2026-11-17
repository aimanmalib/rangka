// mesej.ts: gabung mesej teras dengan mesej aplikasi. / Merge core messages with app messages.

export type PokokMesej = { [kunci: string]: PokokMesej | string };

type Objek = Record<string, unknown>;

function ialahObjek(nilai: unknown): nilai is Objek {
  return typeof nilai === "object" && nilai !== null && !Array.isArray(nilai);
}

/** Gabungan dalam: nilai aplikasi menang. / Deep merge: the app value wins. */
export function gabungMesej(teras: Objek, aplikasi: Objek): PokokMesej {
  const hasil: Objek = { ...teras };
  for (const [kunci, nilai] of Object.entries(aplikasi)) {
    if (kunci === "__proto__") continue;
    const asal = hasil[kunci];
    hasil[kunci] = ialahObjek(nilai) && ialahObjek(asal) ? gabungMesej(asal, nilai) : nilai;
  }
  // Fail mesej ialah JSON: hanya objek dan teks. / Message files are JSON: objects and strings only.
  return hasil as PokokMesej;
}
