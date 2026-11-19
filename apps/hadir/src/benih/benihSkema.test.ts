// Tests of `skemaBenihHadir` and of the real `benih.json` (R1, R2, R5). The real file is only checked for its shape and
// against the real teras members; no count of it is asserted, expectations come from the parsed data.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Peranan } from "@rangka/teras";
import { skema } from "@rangka/teras/pelayan";
import { describe, expect, it } from "vitest";
import benihMentah from "../../benih.json" with { type: "json" };
import { kehadiran, sesiHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { acakRekod, data, emel, jangkaanEmel, ORG_ID, SEKARANG } from "./bantuBenih";
import { semaiHadir, skemaBenihHadir } from "./benih";

type Data = typeof data;

/** Does the schema accept `data` after `ubah` has changed a copy of it? */
function dengan(ubah: (d: Data) => Data): boolean {
  return skemaBenihHadir.safeParse(ubah(structuredClone(data))).success;
}

/** A copy of `d` with sesi `i` replaced by `{ ...sesi, ...ganti }`. */
function ubahSesi(d: Data, i: number, ganti: Partial<Data["sesi"][number]>): Data {
  return { ...d, sesi: d.sesi.map((s, j) => (j === i ? { ...s, ...ganti } : s)) };
}

/** A copy of `d` with one more check-in in sesi `i`. */
function tambahHadir(d: Data, i: number, id: string, minit: number): Data {
  const s = d.sesi[i];
  return ubahSesi(d, i, { hadir: [...(s?.hadir ?? []), { emel: emel(id), minitSelepasMula: minit }] });
}

describe("skemaBenihHadir", () => {
  it("accepts the small data object", () => {
    expect(dengan((d) => d)).toBe(true);
  });

  it("refuses duplicate titles, zero or two open sesi, and a double check-in", () => {
    expect(dengan((d) => ubahSesi(d, 1, { tajuk: d.sesi[0]?.tajuk ?? "" }))).toBe(false);
    expect(dengan((d) => ubahSesi(d, 2, { ditutup: true }))).toBe(false);
    expect(dengan((d) => ubahSesi(d, 0, { ditutup: false }))).toBe(false);
    expect(dengan((d) => tambahHadir(d, 0, "p1", 5))).toBe(false);
  });

  it("refuses an open sesi past its length and check-ins outside the sesi", () => {
    expect(dengan((d) => ubahSesi(d, 2, { mulaMinitLalu: d.sesi[2]?.panjangMinit ?? 0 }))).toBe(false);
    expect(dengan((d) => ubahSesi(d, 2, { panjangMinit: undefined }))).toBe(false);
    expect(dengan((d) => tambahHadir(d, 0, "p5", 30))).toBe(false);
    expect(dengan((d) => tambahHadir(d, 2, "p5", 5))).toBe(false);
  });

  it("allows at most one extra in a chosen list", () => {
    expect(dengan((d) => tambahHadir(d, 1, "p5", 4))).toBe(false);
  });
});

describe("the real benih.json", { timeout: 60_000 }, () => {
  const nyata = skemaBenihHadir.parse(benihMentah);
  const teras = JSON.parse(
    readFileSync(fileURLToPath(new URL("../../../../packages/teras/benih.json", import.meta.url)), "utf-8"),
  ) as { organisasi: { slug: string; nama: string; ahli: { nama: string; emel: string; peranan: Peranan }[] }[] };

  it("passes the schema", () => {
    expect(skemaBenihHadir.safeParse(benihMentah).success).toBe(true);
  });

  it("seeds on the real teras members, with exactly one extra and the data's closed sesi", async () => {
    const org = teras.organisasi.find((o) => o.slug === nyata.organisasi);
    if (org === undefined) throw new Error("organisation missing in the teras seed file");
    const db = await dbUjianHadir();
    await db.insert(skema.organisasi).values({ id: ORG_ID, slug: org.slug, nama: org.nama });
    const t = new Date(Date.UTC(2030, 0, 1));
    for (const [i, a] of org.ahli.entries()) {
      const id = `ahli-${i}`;
      await db
        .insert(skema.pengguna)
        .values({ id, name: a.nama, email: a.emel, emailVerified: false, createdAt: t, updatedAt: t });
      await db.insert(skema.ahli).values({ organisasi_id: ORG_ID, pengguna_id: id, peranan: a.peranan });
    }
    const peranan = new Map(org.ahli.map((a) => [a.emel, a.peranan]));

    const hasil = await semaiHadir(db, nyata, SEKARANG, acakRekod().acak);
    expect(hasil).toEqual({ sesi: nyata.sesi.length, kehadiran: nyata.sesi.flatMap((s) => s.hadir).length });
    expect((await semaiHadir(db, nyata, SEKARANG)).sesi).toBe(0);

    const tambahan = nyata.sesi.flatMap((s) => s.hadir.filter((h) => !jangkaanEmel(s, peranan).has(h.emel)));
    expect(tambahan).toHaveLength(1);
    expect((await db.select().from(kehadiran)).filter((r) => !r.dijangka)).toHaveLength(1);
    const sesi = await db.select().from(sesiHadir);
    expect(sesi.filter((s) => s.status === "dibuka")).toHaveLength(1);
    expect(sesi.filter((s) => s.status === "ditutup")).toHaveLength(nyata.sesi.filter((s) => s.ditutup).length);
  });
});
