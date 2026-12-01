// Tests of `semaiSemulaTempah` (the nightly re-anchor of the haunted-house showcase organisation). The organisation and
// users are fixtures; the seed data is the real benih-rumah-hantu.json with fixture e-mails, and the zone and opening
// hours are read from the teras seed file, so no hours are written here.

import { hariMingguTarikh, minitDariJam, tarikhDiZon } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import { buatOrganisasi, buatPenggunaDanAhli, tulisTetapanOrg } from "@rangka/teras/ujian";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import terasMentah from "../../../../packages/teras/benih.json" with { type: "json" };
import hantuMentah from "../../benih-rumah-hantu.json" with { type: "json" };
import { type BenihTempah, hariBukaKe, semaiTempah, skemaBenihTempah } from "../benih/benih";
import { sumber, tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { buatTempahan } from "../servis/tempahan";
import { tetapanOrgContoh, tetapanTempahContoh, tulisTetapanTempahMentah } from "../ujian/fixture";
import { semaiSemulaTempah } from "./semai";

const ORG_ID = "org-hantu";
const HARI = 86_400_000;
const T1 = Date.UTC(2030, 0, 10, 2, 0, 0); // a Thursday, 10:00 local in the haunted-house zone
const T2 = T1 + 7 * HARI; // the next Thursday
const T3 = T1 + 11 * HARI; // a Monday, a closed day

const asal = skemaBenihTempah.parse(hantuMentah);
const data: BenihTempah = {
  ...asal,
  pengguna: { pentadbir: "pentadbir-hantu@contoh.test", staf: "staf-hantu@contoh.test" },
};
const orgTeras = terasMentah.organisasi.find((o) => o.slug === asal.organisasi);
if (orgTeras === undefined) throw new Error("the haunted house is missing from the teras seed");
const zon = (orgTeras.tetapan as { zonMasa?: string }).zonMasa;
if (zon === undefined) throw new Error("the haunted house has no zonMasa in the teras seed");
const waktu = orgTeras.tetapan.waktuOperasi as ReturnType<typeof tetapanOrgContoh>["waktuOperasi"];
const nol = asal.tempahan.filter((t) => t.hari === 0);
const mulaAwalNol = Math.min(...nol.map((t) => minitDariJam(t.mula)));
const hariNol = (t: number) => hariBukaKe(0, new Date(t), zon, waktu, mulaAwalNol);
const hariSatu = (t: number) => hariBukaKe(1, new Date(t), zon, waktu);
const tarikhMula = (mula: number) => tarikhDiZon(new Date(mula), zon);

async function sediakan(): Promise<Db> {
  const db = await dbUjianTempah();
  await buatOrganisasi(db, ORG_ID, data.organisasi);
  await tulisTetapanOrg(db, ORG_ID, tetapanOrgContoh({ zonMasa: zon, waktuOperasi: waktu }));
  await tulisTetapanTempahMentah(db, ORG_ID, tetapanTempahContoh({ perluKelulusan: true }));
  await buatPenggunaDanAhli(db, ORG_ID, "pentadbir-hantu", "pentadbir");
  await buatPenggunaDanAhli(db, ORG_ID, "staf-hantu", "staf");
  return db;
}

const semuaTempahan = (db: Db) => db.select().from(tempahan).where(eq(tempahan.organisasi_id, ORG_ID));

describe("semaiSemulaTempah", { timeout: 60_000 }, () => {
  it("seeds from a Thursday morning: nothing before that instant, the first booking on that Thursday", async () => {
    const db = await sediakan();
    const hasil = await semaiSemulaTempah(db, data, new Date(T1));
    expect(hasil.tempahan).toBe(data.tempahan.length);

    const baris = await semuaTempahan(db);
    expect(baris).toHaveLength(2);
    for (const r of baris) expect(r.mula).toBeGreaterThanOrEqual(T1);
    const pertama = baris.find((r) => r.tajuk === nol[0]?.tajuk);
    expect(pertama && tarikhMula(pertama.mula)).toBe(tarikhDiZon(new Date(T1), zon));
    expect(hariMingguTarikh(tarikhDiZon(new Date(T1), zon))).toBe("kha");
  });

  it.each([
    ["seven days later", T2],
    ["eleven days later, on a closed Monday", T3],
  ])("re-anchors on a run %s: two bookings, none on the old dates, day 0 on the next open night", async (_n, t) => {
    const db = await sediakan();
    await semaiSemulaTempah(db, data, new Date(T1));
    const lama = new Set((await semuaTempahan(db)).map((r) => r.id));

    await semaiSemulaTempah(db, data, new Date(t));
    const baris = await semuaTempahan(db);
    expect(baris).toHaveLength(2);
    for (const r of baris) {
      expect(lama.has(r.id)).toBe(false);
      expect(r.mula).toBeGreaterThanOrEqual(t);
    }
    const pertama = baris.find((r) => r.tajuk === nol[0]?.tajuk);
    expect(pertama && tarikhMula(pertama.mula)).toBe(hariNol(t));
    const kedua = baris.find((r) => r.tajuk !== nol[0]?.tajuk);
    expect(kedua && tarikhMula(kedua.mula)).toBe(hariSatu(t));
    if (t === T3) expect(waktu[hariMingguTarikh(tarikhDiZon(new Date(t), zon))]).toBeNull();
  });

  it("deletes a visitor's booking on a seeded slot and does not throw", async () => {
    const db = await sediakan();
    await semaiSemulaTempah(db, data, new Date(T1));
    const slot = nol[0];
    if (slot === undefined) throw new Error("no day-0 row in the haunted-house seed");
    const idSumber = (await db.select().from(sumber).where(eq(sumber.organisasi_id, ORG_ID))).find(
      (s) => s.nama_ms === asal.sumber.find((x) => x.kunci === slot.sumber)?.namaMs,
    )?.id;
    if (idSumber === undefined) throw new Error("seeded sumber not found");

    // A visitor takes the slot that the next run will seed.
    const lawat = await buatTempahan(db, {
      organisasiId: ORG_ID,
      aktorId: "staf-hantu",
      sumberId: idSumber,
      tarikh: hariNol(T2),
      mulaSlot: minitDariJam(slot.mula),
      tamatSlot: minitDariJam(slot.tamat),
      tajuk: "Tempahan pelawat",
      sekarang: new Date(T2),
    });
    expect(lawat.ok).toBe(true);

    await expect(semaiSemulaTempah(db, data, new Date(T2))).resolves.toEqual({ sumber: 0, tempahan: 2 });
    const baris = await semuaTempahan(db);
    expect(baris).toHaveLength(2);
    expect(baris.some((r) => r.tajuk === "Tempahan pelawat")).toBe(false);
  });

  it("keeps the sumber rows (same ids, still 3)", async () => {
    const db = await sediakan();
    await semaiSemulaTempah(db, data, new Date(T1));
    const sebelum = (await db.select().from(sumber).where(eq(sumber.organisasi_id, ORG_ID))).map((s) => s.id).sort();
    expect(sebelum).toHaveLength(3);

    await semaiSemulaTempah(db, data, new Date(T2));
    const selepas = (await db.select().from(sumber).where(eq(sumber.organisasi_id, ORG_ID))).map((s) => s.id).sort();
    expect(selepas).toEqual(sebelum);
  });

  it("documents why it exists: semaiTempah alone keeps the first-run dates a week later", async () => {
    const db = await sediakan();
    await semaiTempah(db, data, new Date(T1));
    const hasil = await semaiTempah(db, data, new Date(T2));
    expect(hasil.tempahan).toBe(0);
    const baris = await semuaTempahan(db);
    expect(baris).toHaveLength(2);
    for (const r of baris) expect(r.mula).toBeLessThan(T2);
  });
});
